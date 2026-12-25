import React, { useEffect, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { useAuth } from "./context/AuthContext";
import {
  PREVIEW_AUDIT_LOGS,
  PREVIEW_DOCUMENTS,
  PREVIEW_EXAMS,
  PREVIEW_SECURITY_SETTINGS,
  PREVIEW_SEMESTERS,
  PREVIEW_SUBJECTS,
  PREVIEW_TOPICS,
  PREVIEW_USERS,
} from "./data/seedData";
import { AiTutorPage } from "./pages/AiTutorPage";
import { CoursesPage } from "./pages/CoursesPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LibraryPage } from "./pages/LibraryPage";
import { LoginPage } from "./pages/LoginPage";
import { MockExamsPage } from "./pages/MockExamsPage";
import { SecurityPage } from "./pages/SecurityPage";
import { UsersPage } from "./pages/UsersPage";
import { apiRequest } from "./services/api";
import {
  AccountStatus,
  AuditLog,
  MockExam,
  PageId,
  SecuritySettings,
  Semester,
  StudyDocument,
  StudyTopic,
  Subject,
  User,
  UserRole,
} from "./types";

const STORAGE_KEYS = {
  users: "ashu_users_v1",
  semesters: "ashu_semesters_v1",
  subjects: "ashu_subjects_v1",
  topics: "ashu_topics_v1",
  auditLogs: "ashu_audit_logs_v1",
  securitySettings: "ashu_security_settings_v1",
};

function loadSaved<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore invalid stored data
  }
  return fallback;
}

export const App: React.FC = () => {
  const { user, loading, isLiveApi, logout } = useAuth();
  const [activePage, setActivePage] = useState<PageId>("dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);

  const [users, setUsers] = useState<User[]>(() => (isLiveApi ? [] : loadSaved(STORAGE_KEYS.users, PREVIEW_USERS)));
  const [semesters, setSemesters] = useState<Semester[]>(() =>
    isLiveApi ? [] : loadSaved(STORAGE_KEYS.semesters, PREVIEW_SEMESTERS)
  );
  const [subjects, setSubjects] = useState<Subject[]>(() =>
    isLiveApi ? [] : loadSaved(STORAGE_KEYS.subjects, PREVIEW_SUBJECTS)
  );
  const [topics, setTopics] = useState<StudyTopic[]>(() =>
    isLiveApi ? [] : loadSaved(STORAGE_KEYS.topics, PREVIEW_TOPICS)
  );
  const [documents, setDocuments] = useState<StudyDocument[]>(() => (isLiveApi ? [] : PREVIEW_DOCUMENTS));
  const [exams, setExams] = useState<MockExam[]>(() => (isLiveApi ? [] : PREVIEW_EXAMS));
  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>(() =>
    isLiveApi ? PREVIEW_SECURITY_SETTINGS : loadSaved(STORAGE_KEYS.securitySettings, PREVIEW_SECURITY_SETTINGS)
  );
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() =>
    isLiveApi ? [] : loadSaved(STORAGE_KEYS.auditLogs, PREVIEW_AUDIT_LOGS)
  );

  // Hydrate live PostgreSQL data when connected to FastAPI
  useEffect(() => {
    if (!isLiveApi || !user) return;
    let cancelled = false;

    const loadLiveData = async () => {
      try {
        const [sems, subjs, docs, exList] = await Promise.all([
          apiRequest<Semester[]>("/api/academics/semesters"),
          apiRequest<Subject[]>("/api/academics/subjects"),
          apiRequest<StudyDocument[]>("/api/documents"),
          apiRequest<MockExam[]>("/api/exams"),
        ]);
        if (cancelled) return;
        setSemesters(sems);
        setSubjects(subjs);
        setDocuments(docs);
        setExams(exList);

        const topicArrays = await Promise.all(
          subjs.map((s) => apiRequest<StudyTopic[]>(`/api/academics/subjects/${s.id}/topics`))
        );
        if (!cancelled) setTopics(topicArrays.flat());

        if (user.role === "super_admin" || user.role === "admin") {
          const userList = await apiRequest<User[]>("/api/users");
          if (!cancelled) setUsers(userList);
        }
        if (user.role === "super_admin") {
          const [sec, logs] = await Promise.all([
            apiRequest<SecuritySettings>("/api/security/settings"),
            apiRequest<AuditLog[]>("/api/security/audit-logs"),
          ]);
          if (!cancelled) {
            setSecuritySettings(sec);
            setAuditLogs(logs);
          }
        }
      } catch (err) {
        console.error("Failed to load live API data:", err);
      }
    };

    loadLiveData();
    return () => {
      cancelled = true;
    };
  }, [isLiveApi, user]);

  // Persist Preview Mode edits locally
  useEffect(() => {
    if (isLiveApi) return;
    try {
      localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
      localStorage.setItem(STORAGE_KEYS.auditLogs, JSON.stringify(auditLogs));
      localStorage.setItem(STORAGE_KEYS.securitySettings, JSON.stringify(securitySettings));
      localStorage.setItem(STORAGE_KEYS.semesters, JSON.stringify(semesters));
      localStorage.setItem(STORAGE_KEYS.subjects, JSON.stringify(subjects));
      localStorage.setItem(STORAGE_KEYS.topics, JSON.stringify(topics));
    } catch {
      // ignore storage quota errors
    }
  }, [isLiveApi, users, auditLogs, securitySettings, semesters, subjects, topics]);

  const handlePreviewRegister = (
    fullName: string,
    email: string,
    semesterLabel: string
  ): { ok: boolean; message: string } => {
    if (!securitySettings.allow_registration) {
      return { ok: false, message: "New registrations are currently disabled by the Super Admin." };
    }
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();
    if (!cleanName || !cleanEmail.includes("@")) {
      return { ok: false, message: "Please enter a valid full name and email address." };
    }
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, message: "An account with this email already exists in Users & Approvals." };
    }

    const initials =
      cleanName
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase() || "")
        .join("") || "ST";
    const status: AccountStatus = securitySettings.require_admin_approval ? "pending" : "approved";
    const newUser: User = {
      id: `u-req-${Date.now()}`,
      full_name: cleanName,
      email: cleanEmail,
      role: "student",
      status,
      avatar_initials: initials,
      semester_label: semesterLabel,
      is_protected: false,
      last_login_at: null,
      created_at: new Date().toISOString(),
    };

    setUsers((prev) => [newUser, ...prev]);
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        actor_email: cleanEmail,
        actor_role: "student",
        action: "USER_REGISTERED",
        target_type: "user",
        target_id: newUser.id,
        severity: "info",
        ip_address: "session",
        details: { status, semester: semesterLabel },
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);

    return {
      ok: true,
      message:
        status === "pending"
          ? `Access request submitted for ${cleanName}! Open Super Admin – You → Users & Approvals to approve it.`
          : `Account created for ${cleanName} and approved automatically.`,
    };
  };

  if (loading) {
    return (
      <div className="aurora-bg min-h-screen flex items-center justify-center">
        <div className="text-sm font-medium text-slate-300 animate-pulse">Loading Ashustudy Hub…</div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage semesters={semesters.length ? semesters : PREVIEW_SEMESTERS} onPreviewRegister={handlePreviewRegister} />;
  }

  const pushAudit = (action: string, severity: AuditLog["severity"] = "info", details: Record<string, unknown> = {}) => {
    if (isLiveApi) return;
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        actor_email: user.email,
        actor_role: user.role,
        action,
        severity,
        ip_address: "session",
        details,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  // Semester CRUD
  const handleAddSemester = async (sem: { name: string; code: string }) => {
    if (isLiveApi) {
      const created = await apiRequest<Semester>("/api/academics/semesters", {
        method: "POST",
        body: JSON.stringify({ ...sem, sort_order: semesters.length + 1 }),
      });
      setSemesters((prev) => [...prev, created]);
      return;
    }
    setSemesters((prev) => [
      ...prev,
      { id: `sem-${Date.now()}`, name: sem.name, code: sem.code, sort_order: prev.length + 1, is_active: true },
    ]);
    pushAudit("SEMESTER_CREATED", "info", sem);
  };

  const handleUpdateSemester = async (id: string, patch: { name: string; code: string }) => {
    if (isLiveApi) {
      const updated = await apiRequest<Semester>(`/api/academics/semesters/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setSemesters((prev) => prev.map((s) => (s.id === id ? updated : s)));
      return;
    }
    setSemesters((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    pushAudit("SEMESTER_UPDATED", "info", { id, ...patch });
  };

  // Subject (Course) CRUD
  const handleAddSubject = async (newSubj: Omit<Subject, "id" | "is_published">) => {
    if (isLiveApi) {
      const created = await apiRequest<Subject>("/api/academics/subjects", {
        method: "POST",
        body: JSON.stringify(newSubj),
      });
      setSubjects((prev) => [...prev, created]);
      return;
    }
    setSubjects((prev) => [...prev, { ...newSubj, id: `sub-${Date.now()}`, is_published: true }]);
    pushAudit("SUBJECT_CREATED", "info", { code: newSubj.code, title: newSubj.title });
  };

  const handleUpdateSubject = async (id: string, patch: Partial<Omit<Subject, "id">>) => {
    if (isLiveApi) {
      const updated = await apiRequest<Subject>(`/api/academics/subjects/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setSubjects((prev) => prev.map((s) => (s.id === id ? updated : s)));
      return;
    }
    setSubjects((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    pushAudit("SUBJECT_UPDATED", "info", { id, ...patch });
  };

  const handleDeleteSubject = async (id: string) => {
    const target = subjects.find((s) => s.id === id);
    if (isLiveApi) {
      await apiRequest(`/api/academics/subjects/${id}`, { method: "DELETE" });
    }
    setSubjects((prev) => prev.filter((s) => s.id !== id));
    setTopics((prev) => prev.filter((t) => t.subject_id !== id));
    pushAudit("SUBJECT_DELETED", "warning", { code: target?.code, title: target?.title });
  };

  // Topic CRUD
  const handleToggleTopic = async (topicId: string) => {
    setTopics((prev) => prev.map((t) => (t.id === topicId ? { ...t, completed: !t.completed } : t)));
    if (isLiveApi) {
      await apiRequest(`/api/academics/topics/${topicId}/toggle`, { method: "POST" });
    }
  };

  const handleAddTopic = async (newTopic: Omit<StudyTopic, "id" | "completed" | "order_index">) => {
    const orderIdx = topics.filter((t) => t.subject_id === newTopic.subject_id).length + 1;
    if (isLiveApi) {
      const created = await apiRequest<StudyTopic>("/api/academics/topics", {
        method: "POST",
        body: JSON.stringify({ ...newTopic, order_index: orderIdx }),
      });
      setTopics((prev) => [...prev, created]);
      return;
    }
    setTopics((prev) => [
      ...prev,
      { ...newTopic, id: `top-${Date.now()}`, order_index: orderIdx, completed: false },
    ]);
    pushAudit("TOPIC_CREATED", "info", { title: newTopic.title });
  };

  const handleUpdateTopic = async (id: string, patch: Partial<Omit<StudyTopic, "id" | "subject_id">>) => {
    if (isLiveApi) {
      const updated = await apiRequest<StudyTopic>(`/api/academics/topics/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setTopics((prev) => prev.map((t) => (t.id === id ? { ...updated, completed: t.completed } : t)));
      return;
    }
    setTopics((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    pushAudit("TOPIC_UPDATED", "info", { id, title: patch.title });
  };

  const handleDeleteTopic = (id: string) => {
    setTopics((prev) => prev.filter((t) => t.id !== id));
    pushAudit("TOPIC_DELETED", "info", { id });
  };

  const handleAddDocument = (doc: StudyDocument) => {
    setDocuments((prev) => [doc, ...prev]);
    pushAudit("PDF_UPLOADED", "info", { title: doc.title, status: doc.status });
  };

  const handleModerateDoc = async (docId: string, status: "approved" | "rejected") => {
    if (isLiveApi) {
      const updated = await apiRequest<StudyDocument>(`/api/documents/${docId}/moderate`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setDocuments((prev) => prev.map((d) => (d.id === docId ? updated : d)));
      return;
    }
    setDocuments((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, status, is_rag_indexed: status === "approved" } : d))
    );
    pushAudit(status === "approved" ? "PDF_APPROVED" : "PDF_REJECTED", "info", { docId });
  };

  const handleDeleteDoc = async (docId: string) => {
    const target = documents.find((d) => d.id === docId);
    if (isLiveApi) {
      await apiRequest(`/api/documents/${docId}`, { method: "DELETE" });
    }
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    pushAudit("PDF_DELETED", "warning", { docId, title: target?.title });
  };

  const handleUpdateUser = async (id: string, patch: { status?: AccountStatus; role?: UserRole }) => {
    if (isLiveApi) {
      const updated = await apiRequest<User>(`/api/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setUsers((prev) => prev.map((u) => (u.id === id ? updated : u)));
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
    pushAudit("USER_UPDATED", patch.role ? "warning" : "info", { userId: id, ...patch });
  };

  const handleResetPassword = async (id: string, newPassword: string) => {
    if (isLiveApi) {
      await apiRequest(`/api/users/${id}/reset-password`, {
        method: "POST",
        body: JSON.stringify({ new_password: newPassword }),
      });
      return;
    }
    pushAudit("USER_PASSWORD_RESET_BY_SUPER_ADMIN", "warning", { userId: id });
  };

  const handleCreateUser = async (newUser: {
    full_name: string;
    email: string;
    password: string;
    role: UserRole;
    semester_label: string;
  }) => {
    if (isLiveApi) {
      const created = await apiRequest<User>("/api/users", {
        method: "POST",
        body: JSON.stringify({ ...newUser, status: "approved" }),
      });
      setUsers((prev) => [created, ...prev]);
      return;
    }
    const initials =
      newUser.full_name
        .split(" ")
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase() || "")
        .join("") || "AS";
    setUsers((prev) => [
      {
        id: `u-${Date.now()}`,
        full_name: newUser.full_name,
        email: newUser.email,
        role: newUser.role,
        status: "approved",
        avatar_initials: initials,
        semester_label: newUser.semester_label,
        is_protected: false,
        last_login_at: null,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
    pushAudit("USER_CREATED_BY_SUPER_ADMIN", newUser.role === "admin" ? "warning" : "info", {
      email: newUser.email,
      role: newUser.role,
    });
  };

  const handleUpdateSettings = async (patch: Partial<SecuritySettings>) => {
    if (isLiveApi) {
      const updated = await apiRequest<SecuritySettings>("/api/security/settings", {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setSecuritySettings(updated);
      return;
    }
    setSecuritySettings((prev) => ({ ...prev, ...patch, updated_at: new Date().toISOString() }));
    pushAudit("SECURITY_SETTINGS_UPDATED", "critical", patch);
  };

  const pendingUsersCount = users.filter((u) => u.status === "pending").length;
  const pendingDocsCount = documents.filter((d) => d.status === "pending_review").length;

  // Enforce client-side route guards matching backend RBAC
  const safePage: PageId =
    activePage === "security" && user.role !== "super_admin"
      ? "dashboard"
      : activePage === "users" && user.role === "student"
      ? "dashboard"
      : activePage;

  return (
    <div className="aurora-bg min-h-screen flex text-slate-100">
      <div className="dot-grid fixed inset-0 pointer-events-none opacity-45" />

      <Sidebar
        user={user}
        activePage={safePage}
        onNavigate={setActivePage}
        onLogout={logout}
        pendingUsersCount={pendingUsersCount}
        pendingDocsCount={pendingDocsCount}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <TopBar activePage={safePage} isLiveApi={isLiveApi} onOpenMobile={() => setMobileOpen(true)} />

        <main className="flex-1 p-5 lg:p-8 max-w-7xl w-full mx-auto">
          {safePage === "dashboard" && (
            <DashboardPage
              user={user}
              subjects={subjects}
              topics={topics}
              documents={documents}
              users={users}
              auditLogs={auditLogs}
              onNavigate={setActivePage}
            />
          )}
          {safePage === "courses" && (
            <CoursesPage
              user={user}
              semesters={semesters}
              subjects={subjects}
              topics={topics}
              onToggleTopic={handleToggleTopic}
              onAddSubject={handleAddSubject}
              onUpdateSubject={handleUpdateSubject}
              onDeleteSubject={handleDeleteSubject}
              onAddSemester={handleAddSemester}
              onUpdateSemester={handleUpdateSemester}
              onAddTopic={handleAddTopic}
              onUpdateTopic={handleUpdateTopic}
              onDeleteTopic={handleDeleteTopic}
            />
          )}
          {safePage === "library" && (
            <LibraryPage
              user={user}
              subjects={subjects}
              documents={documents}
              maxUploadMb={securitySettings.max_upload_size_mb}
              onAddDocument={handleAddDocument}
              onModerateDoc={handleModerateDoc}
              onDeleteDoc={handleDeleteDoc}
            />
          )}
          {safePage === "ai-tutor" && <AiTutorPage subjects={subjects} />}
          {safePage === "exams" && <MockExamsPage exams={exams} subjects={subjects} />}
          {safePage === "users" && (
            <UsersPage
              currentUser={user}
              users={users}
              onUpdateUser={handleUpdateUser}
              onCreateUser={handleCreateUser}
              onResetPassword={handleResetPassword}
            />
          )}
          {safePage === "security" && (
            <SecurityPage
              settings={securitySettings}
              auditLogs={auditLogs}
              onUpdateSettings={handleUpdateSettings}
              onLogBackup={() => pushAudit("BACKUP_SNAPSHOT_EXPORTED", "warning")}
            />
          )}
        </main>
      </div>
    </div>
  );
};

export default App;
