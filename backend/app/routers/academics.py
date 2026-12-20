from datetime import datetime, timezone
from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_roles
from app.db.models import Semester, StudyTopic, Subject, TopicProgress, User
from app.db.session import get_db
from app.schemas.api_schemas import (
    SemesterCreate,
    SemesterOut,
    SemesterUpdate,
    SubjectCreate,
    SubjectOut,
    SubjectUpdate,
    TopicCreate,
    TopicOut,
    TopicUpdate,
)
from app.services.audit import log_security_event

router = APIRouter(prefix="/api/academics", tags=["Semesters, Subjects & Topics"])


@router.get("/semesters", response_model=List[SemesterOut])
def list_semesters(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(Semester).order_by(Semester.sort_order.asc()).all()


@router.post("/semesters", response_model=SemesterOut, status_code=status.HTTP_201_CREATED)
def create_semester(
    payload: SemesterCreate,
    request: Request,
    current_user: User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    sem = Semester(
        name=payload.name.strip(),
        code=payload.code.upper().strip(),
        sort_order=payload.sort_order,
        created_by=current_user.id,
    )
    db.add(sem)
    db.commit()
    db.refresh(sem)
    log_security_event(
        db, action="SEMESTER_CREATED", actor=current_user, target_type="semester", target_id=str(sem.id), request=request
    )
    return sem


@router.patch("/semesters/{semester_id}", response_model=SemesterOut)
def update_semester(
    semester_id: UUID,
    payload: SemesterUpdate,
    request: Request,
    current_user: User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    sem = db.query(Semester).filter(Semester.id == semester_id).first()
    if not sem:
        raise HTTPException(status_code=404, detail="Semester not found.")
    if payload.name is not None:
        sem.name = payload.name.strip()
    if payload.code is not None:
        sem.code = payload.code.upper().strip()
    if payload.sort_order is not None:
        sem.sort_order = payload.sort_order
    db.commit()
    db.refresh(sem)
    log_security_event(
        db,
        action="SEMESTER_UPDATED",
        actor=current_user,
        target_type="semester",
        target_id=str(sem.id),
        request=request,
        details=payload.model_dump(exclude_none=True),
    )
    return sem


@router.get("/subjects", response_model=List[SubjectOut])
def list_subjects(
    semester_id: UUID | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Subject)
    if semester_id:
        q = q.filter(Subject.semester_id == semester_id)
    return q.order_by(Subject.code.asc()).all()


@router.post("/subjects", response_model=SubjectOut, status_code=status.HTTP_201_CREATED)
def create_subject(
    payload: SubjectCreate,
    request: Request,
    current_user: User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    if not db.query(Semester).filter(Semester.id == payload.semester_id).first():
        raise HTTPException(status_code=404, detail="Semester not found.")
    subj = Subject(
        semester_id=payload.semester_id,
        code=payload.code.upper().strip(),
        title=payload.title.strip(),
        description=payload.description,
        accent_color=payload.accent_color,
        credits=payload.credits,
    )
    db.add(subj)
    db.commit()
    db.refresh(subj)
    log_security_event(
        db, action="SUBJECT_CREATED", actor=current_user, target_type="subject", target_id=str(subj.id), request=request
    )
    return subj


@router.patch("/subjects/{subject_id}", response_model=SubjectOut)
def update_subject(
    subject_id: UUID,
    payload: SubjectUpdate,
    request: Request,
    current_user: User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    subj = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
    if payload.semester_id is not None:
        if not db.query(Semester).filter(Semester.id == payload.semester_id).first():
            raise HTTPException(status_code=404, detail="Target semester not found.")
        subj.semester_id = payload.semester_id
    if payload.code is not None:
        subj.code = payload.code.upper().strip()
    if payload.title is not None:
        subj.title = payload.title.strip()
    if payload.description is not None:
        subj.description = payload.description
    if payload.accent_color is not None:
        subj.accent_color = payload.accent_color
    if payload.credits is not None:
        subj.credits = payload.credits
    db.commit()
    db.refresh(subj)
    log_security_event(
        db,
        action="SUBJECT_UPDATED",
        actor=current_user,
        target_type="subject",
        target_id=str(subj.id),
        request=request,
        details=payload.model_dump(exclude_none=True),
    )
    return subj


@router.delete("/subjects/{subject_id}")
def delete_subject(
    subject_id: UUID,
    request: Request,
    current_user: User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    subj = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
    code = subj.code
    db.delete(subj)
    db.commit()
    log_security_event(
        db,
        action="SUBJECT_DELETED",
        actor=current_user,
        target_type="subject",
        target_id=str(subject_id),
        severity="warning",
        request=request,
        details={"code": code},
    )
    return {"message": "Subject deleted."}


@router.get("/subjects/{subject_id}/topics", response_model=List[TopicOut])
def list_topics(
    subject_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    topics = db.query(StudyTopic).filter(StudyTopic.subject_id == subject_id).order_by(StudyTopic.order_index.asc()).all()
    progress = {
        tp.topic_id: tp.completed
        for tp in db.query(TopicProgress).filter(TopicProgress.user_id == current_user.id).all()
    }
    return [
        TopicOut(
            id=t.id,
            subject_id=t.subject_id,
            title=t.title,
            summary=t.summary,
            markdown_notes=t.markdown_notes,
            order_index=t.order_index,
            estimated_mins=t.estimated_mins,
            completed=bool(progress.get(t.id, False)),
        )
        for t in topics
    ]


@router.post("/topics", response_model=TopicOut, status_code=status.HTTP_201_CREATED)
def create_topic(
    payload: TopicCreate,
    current_user: User = Depends(require_roles("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    topic = StudyTopic(**payload.model_dump())
    db.add(topic)
    db.commit()
    db.refresh(topic)
    return TopicOut(
        id=topic.id,
        subject_id=topic.subject_id,
        title=topic.title,
        summary=topic.summary,
        markdown_notes=topic.markdown_notes,
        order_index=topic.order_index,
        estimated_mins=topic.estimated_mins,
        completed=False,
    )


@router.patch("/topics/{topic_id}", response_model=TopicOut)
def update_topic(
    topic_id: UUID,
    payload: TopicUpdate,
    current_user: User = Depends(require_roles("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    topic = db.query(StudyTopic).filter(StudyTopic.id == topic_id).first()
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found.")
    if payload.title is not None:
        topic.title = payload.title.strip()
    if payload.summary is not None:
        topic.summary = payload.summary
    if payload.markdown_notes is not None:
        topic.markdown_notes = payload.markdown_notes
    if payload.estimated_mins is not None:
        topic.estimated_mins = payload.estimated_mins
    db.commit()
    db.refresh(topic)
    return TopicOut(
        id=topic.id,
        subject_id=topic.subject_id,
        title=topic.title,
        summary=topic.summary,
        markdown_notes=topic.markdown_notes,
        order_index=topic.order_index,
        estimated_mins=topic.estimated_mins,
        completed=False,
    )


@router.post("/topics/{topic_id}/toggle")
def toggle_topic_progress(
    topic_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tp = (
        db.query(TopicProgress)
        .filter(TopicProgress.user_id == current_user.id, TopicProgress.topic_id == topic_id)
        .first()
    )
    if tp:
        tp.completed = not tp.completed
        tp.completed_at = datetime.now(timezone.utc) if tp.completed else None
    else:
        tp = TopicProgress(
            user_id=current_user.id,
            topic_id=topic_id,
            completed=True,
            completed_at=datetime.now(timezone.utc),
        )
        db.add(tp)
    db.commit()
    return {"topic_id": str(topic_id), "completed": tp.completed}
