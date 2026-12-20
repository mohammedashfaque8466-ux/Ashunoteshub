from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.models import ExamAttempt, ExamQuestion, MockExam, User
from app.db.session import get_db
from app.schemas.api_schemas import ExamResultOut, ExamSubmitRequest, QuestionFeedback

router = APIRouter(prefix="/api/exams", tags=["Mock Exams"])


@router.get("")
def list_exams(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    exams = db.query(MockExam).filter(MockExam.is_published.is_(True)).all()
    results = []
    for e in exams:
        questions = db.query(ExamQuestion).filter(ExamQuestion.exam_id == e.id).order_by(ExamQuestion.order_index.asc()).all()
        results.append(
            {
                "id": str(e.id),
                "subject_id": str(e.subject_id),
                "title": e.title,
                "description": e.description,
                "duration_minutes": e.duration_minutes,
                "pass_percentage": e.pass_percentage,
                "question_count": len(questions),
                # Never leak correct_index to the frontend before submission!
                "questions": [
                    {
                        "id": str(q.id),
                        "prompt": q.prompt,
                        "options": q.options,
                        "difficulty": q.difficulty,
                    }
                    for q in questions
                ],
            }
        )
    return results


@router.post("/{exam_id}/submit", response_model=ExamResultOut)
def submit_exam(
    exam_id: UUID,
    payload: ExamSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    exam = db.query(MockExam).filter(MockExam.id == exam_id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Mock exam not found.")

    questions = db.query(ExamQuestion).filter(ExamQuestion.exam_id == exam_id).all()
    if not questions:
        raise HTTPException(status_code=400, detail="This exam has no questions configured.")

    score = 0
    feedback: List[QuestionFeedback] = []
    for q in questions:
        selected = payload.answers.get(str(q.id))
        is_correct = selected is not None and selected == q.correct_index
        if is_correct:
            score += 1
        feedback.append(
            QuestionFeedback(
                question_id=str(q.id),
                correct_index=q.correct_index,
                selected_index=selected,
                is_correct=is_correct,
                explanation=q.explanation,
            )
        )

    total = len(questions)
    pct = round((score / total) * 100, 2)
    passed = pct >= exam.pass_percentage

    attempt = ExamAttempt(
        exam_id=exam.id,
        user_id=current_user.id,
        answers=payload.answers,
        score=score,
        total_questions=total,
        percentage=pct,
        passed=passed,
        duration_seconds=payload.duration_seconds,
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)

    return ExamResultOut(
        attempt_id=attempt.id,
        exam_id=exam.id,
        score=score,
        total_questions=total,
        percentage=pct,
        passed=passed,
        feedback=feedback,
    )
