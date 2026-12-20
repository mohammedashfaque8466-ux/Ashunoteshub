-- ============================================================================
-- Ashustudy Hub - Seed Data (Safe to re-run with ON CONFLICT DO NOTHING)
-- Note: Do NOT put plaintext Super Admin passwords in SQL files!
-- Use `python database/create_super_admin.py` to securely create your account.
-- ============================================================================

-- Singleton security settings row
INSERT INTO security_settings (
    id,
    allow_registration,
    require_admin_approval,
    allow_student_uploads,
    ai_tutor_enabled,
    maintenance_mode,
    max_login_attempts,
    lockout_minutes,
    session_timeout_mins,
    max_upload_size_mb
) VALUES (
    1, TRUE, TRUE, TRUE, TRUE, FALSE, 5, 15, 30, 15
) ON CONFLICT (id) DO NOTHING;

-- Semesters
INSERT INTO semesters (name, code, sort_order, is_active) VALUES
    ('Semester 1 - Foundations', 'SEM-01', 1, TRUE),
    ('Semester 2 - Core Engineering', 'SEM-02', 2, TRUE),
    ('Semester 3 - Advanced Systems', 'SEM-03', 3, TRUE)
ON CONFLICT (code) DO NOTHING;

-- Subjects
INSERT INTO subjects (semester_id, code, title, description, accent_color, credits, is_published)
SELECT id, 'CS101', 'Data Structures & Algorithms', 'Arrays, trees, graphs, dynamic programming, and asymptotic complexity analysis.', '#7c3aed', 4, TRUE
FROM semesters WHERE code = 'SEM-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO subjects (semester_id, code, title, description, accent_color, credits, is_published)
SELECT id, 'CS102', 'Database Management Systems', 'Relational algebra, normalization, indexing, ACID transactions, and PostgreSQL tuning.', '#06b6d4', 4, TRUE
FROM semesters WHERE code = 'SEM-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO subjects (semester_id, code, title, description, accent_color, credits, is_published)
SELECT id, 'CS201', 'Operating Systems', 'Process scheduling, concurrency, deadlocks, virtual memory, and file systems.', '#10b981', 4, TRUE
FROM semesters WHERE code = 'SEM-02'
ON CONFLICT (code) DO NOTHING;

INSERT INTO subjects (semester_id, code, title, description, accent_color, credits, is_published)
SELECT id, 'CS301', 'Artificial Intelligence & RAG', 'Transformers, embeddings, vector retrieval, prompt grounding, and local LLM serving.', '#f59e0b', 4, TRUE
FROM semesters WHERE code = 'SEM-03'
ON CONFLICT (code) DO NOTHING;

-- Study Topics for CS101
INSERT INTO study_topics (subject_id, title, summary, markdown_notes, order_index, estimated_mins)
SELECT s.id, t.title, t.summary, t.notes, t.ord, t.mins
FROM subjects s
CROSS JOIN (VALUES
    ('Time & Space Complexity (Big-O)', 'Analyze best, average, and worst-case growth rates.', 'Focus on dominant terms, recurrence relations (Master Theorem), and amortized analysis for dynamic arrays.', 1, 35),
    ('Trees, Heaps & Balanced BSTs', 'AVL rotations, binary heap operations, and traversals.', 'In-order traversal of a BST yields sorted output. Heapify builds a binary heap in O(n) time.', 2, 45),
    ('Graph Algorithms & Shortest Paths', 'BFS, DFS, Dijkstra, Bellman-Ford, and MSTs.', 'Dijkstra requires non-negative edge weights and runs in O((V + E) log V) with a min-heap.', 3, 55),
    ('Dynamic Programming Patterns', 'Memoization vs tabulation across classic problems.', 'Identify optimal substructure and overlapping subproblems before writing the state transition.', 4, 60)
) AS t(title, summary, notes, ord, mins)
WHERE s.code = 'CS101'
  AND NOT EXISTS (SELECT 1 FROM study_topics st WHERE st.subject_id = s.id AND st.title = t.title);

-- Study Topics for CS102
INSERT INTO study_topics (subject_id, title, summary, markdown_notes, order_index, estimated_mins)
SELECT s.id, t.title, t.summary, t.notes, t.ord, t.mins
FROM subjects s
CROSS JOIN (VALUES
    ('Normalization (1NF to BCNF)', 'Eliminating update, insert, and delete anomalies.', 'BCNF ensures every non-trivial functional dependency has a superkey on the left-hand side.', 1, 40),
    ('PostgreSQL Indexing (B-Tree & GIN)', 'Speeding up lookups, JSONB queries, and full-text search.', 'Use B-Tree for equality/range queries and GIN for JSONB, arrays, and tsvector columns.', 2, 50),
    ('ACID Transactions & Isolation Levels', 'Read Committed, Repeatable Read, and Serializable.', 'PostgreSQL uses MVCC so readers never block writers and writers never block readers.', 3, 45)
) AS t(title, summary, notes, ord, mins)
WHERE s.code = 'CS102'
  AND NOT EXISTS (SELECT 1 FROM study_topics st WHERE st.subject_id = s.id AND st.title = t.title);

-- Study Topics for CS301
INSERT INTO study_topics (subject_id, title, summary, markdown_notes, order_index, estimated_mins)
SELECT s.id, t.title, t.summary, t.notes, t.ord, t.mins
FROM subjects s
CROSS JOIN (VALUES
    ('Chunking & Embedding Pipelines', 'Preparing PDF lecture notes for semantic retrieval.', 'Keep chunk overlaps around 10-15% so definitions split across boundaries remain searchable.', 1, 35),
    ('Ollama Local Inference & Grounding', 'Serving local LLMs and citing verified course context.', 'Always instruct the LLM to refuse claims absent from retrieved chunks to minimize hallucination.', 2, 40)
) AS t(title, summary, notes, ord, mins)
WHERE s.code = 'CS301'
  AND NOT EXISTS (SELECT 1 FROM study_topics st WHERE st.subject_id = s.id AND st.title = t.title);

-- Sample Mock Exam for CS101
INSERT INTO mock_exams (subject_id, title, description, duration_minutes, pass_percentage, is_published)
SELECT id, 'DSA Mastery Checkpoint #1', 'Timed quiz covering Big-O complexity, binary heaps, and graph shortest paths.', 15, 60, TRUE
FROM subjects WHERE code = 'CS101'
  AND NOT EXISTS (SELECT 1 FROM mock_exams WHERE title = 'DSA Mastery Checkpoint #1');

INSERT INTO exam_questions (exam_id, prompt, options, correct_index, explanation, difficulty, order_index)
SELECT e.id, q.prompt, q.options::jsonb, q.correct_idx, q.explanation, q.diff::difficulty_level, q.ord
FROM mock_exams e
CROSS JOIN (VALUES
    ('What is the worst-case time complexity of building a binary heap from an unsorted array of n elements using Floyd''s bottom-up heapify?', '["O(n log n)", "O(n)", "O(log n)", "O(n^2)"]', 1, 'Most nodes are near the bottom of the tree and sift down only a few levels, summing to O(n).', 'medium', 1),
    ('Which shortest-path algorithm correctly handles negative edge weights (without negative cycles)?', '["Dijkstra''s algorithm", "Prim''s algorithm", "Bellman-Ford algorithm", "Breadth-First Search"]', 2, 'Bellman-Ford relaxes all edges V-1 times, safely propagating negative edge weights.', 'easy', 2),
    ('Which traversal of a valid Binary Search Tree always outputs keys in strictly ascending order?', '["Pre-order", "Post-order", "Level-order", "In-order"]', 3, 'In-order traversal visits Left -> Root -> Right, yielding sorted ascending order.', 'easy', 3)
) AS q(prompt, options, correct_idx, explanation, diff, ord)
WHERE e.title = 'DSA Mastery Checkpoint #1'
  AND NOT EXISTS (SELECT 1 FROM exam_questions eq WHERE eq.exam_id = e.id AND eq.order_index = q.ord);
