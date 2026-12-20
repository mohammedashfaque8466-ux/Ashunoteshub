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
import {
  AccountStatus,
  AuditLog,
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

  const [users, setUsers] = useState<User[]>(() => loadSaved(STORAGE_KEYS.users, PREVIEW_USERS));
  const [semesters, setSemesters] = useState<Semester[]>(() => loadSaved(STORAGE_KEYS.semesters, PREVIEW_SEMESTERS));
  const [subjects, setSubjects] = useState<Subject[]>(() => loadSaved(STORAGE_KEYS.subjects, PREVIEW_SUBJECTS));
  const [topics, setTopics] = useState<StudyTopic[]>(() => loadSaved(STORAGE_KEYS.topics, PREVIEW_TOPICS));
  const [documents, setDocuments] = useState<StudyDocument[]>(PREVIEW_DOCUMENTS);
  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>(() =>
    loadSaved(STORAGE_KEYS.securitySettings, PREVIEW_SECURITY_SETTINGS)
  );
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => loadSaved(STORAGE_KEYS.auditLogs, PREVIEW_AUDIT_LOGS));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
    } catch {
      // ignore storage quota errors
    }
  }, [users]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.auditLogs, JSON.stringify(auditLogs));
    } catch {
      // ignore storage quota errors
    }
  }, [auditLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.securitySettings, JSON.stringify(securitySettings));
    } catch {
      // ignore storage quota errors
    }
  }, [securitySettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.semesters, JSON.stringify(semesters));
    } catch {
      // ignore storage quota errors
    }
  }, [semesters]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.subjects, JSON.stringify(subjects));
    } catch {
      // ignore storage quota errors
    }
  }, [subjects]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.topics, JSON.stringify(topics));
    } catch {
      // ignore storage quota errors
    }
  }, [topics]);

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
    return <LoginPage semesters={semesters} onPreviewRegister={handlePreviewRegister} />;
  }

  const pushAudit = (action: string, severity: AuditLog["severity"] = "info", details: Record<string, unknown> = {}) => {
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
  const handleAddSemester = (sem: { name: string; code: string }) => {
    setSemesters((prev) => [
      ...prev,
      { id: `sem-${Date.now()}`, name: sem.name, code: sem.code, sort_order: prev.length + 1, is_active: true },
    ]);
    pushAudit("SEMESTER_CREATED", "info", sem);
  };

  const handleUpdateSemester = (id: string, patch: { name: string; code: string }) => {
    setSemesters((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    pushAudit("SEMESTER_UPDATED", "info", { id, ...patch });
  };

  // Subject (Course) CRUD
  const handleAddSubject = (newSubj: Omit<Subject, "id" | "is_published">) => {
    setSubjects((prev) => [...prev, { ...newSubj, id: `sub-${Date.now()}`, is_published: true }]);
    pushAudit("SUBJECT_CREATED", "info", { code: newSubj.code, title: newSubj.title });
  };

  const handleUpdateSubject = (id: string, patch: Partial<Omit<Subject, "id">>) => {
    setSubjects((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    pushAudit("SUBJECT_UPDATED", "info", { id, ...patch });
  };

  const handleDeleteSubject = (id: string) => {
    const target = subjects.find((s) => s.id === id);
    setSubjects((prev) => prev.filter((s) => s.id !== id));
    setTopics((prev) => prev.filter((t) => t.subject_id !== id));
    pushAudit("SUBJECT_DELETED", "warning", { code: target?.code, title: target?.title });
  };

  // Topic CRUD
  const handleToggleTopic = (topicId: string) => {
    setTopics((prev) => prev.map((t) => (t.id === topicId ? { ...t, completed: !t.completed } : t)));
  };

  const handleAddTopic = (newTopic: Omit<StudyTopic, "id" | "completed" | "order_index">) => {
    setTopics((prev) => [
      ...prev,
      {
        ...newTopic,
        id: `top-${Date.now()}`,
        order_index: prev.filter((t) => t.subject_id === newTopic.subject_id).length + 1,
        completed: false,
      },
    ]);
    pushAudit("TOPIC_CREATED", "info", { title: newTopic.title });
  };

  const handleUpdateTopic = (id: string, patch: Partial<Omit<StudyTopic, "id" | "subject_id">>) => {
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

  const handleModerateDoc = (docId: string, status: "approved" | "rejected") => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, status, is_rag_indexed: status === "approved" } : d))
    );
    pushAudit(status === "approved" ? "PDF_APPROVED" : "PDF_REJECTED", "info", { docId });
  };

  const handleUpdateUser = (id: string, patch: { status?: AccountStatus; role?: UserRole }) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
    pushAudit("USER_UPDATED", patch.role ? "warning" : "info", { userId: id, ...patch });
  };

  const handleCreateUser = (newUser: { full_name: string; email: string; role: UserRole; semester_label: string }) => {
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

  const handleUpdateSettings = (patch: Partial<SecuritySettings>) => {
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
            />
          )}
          {safePage === "ai-tutor" && <AiTutorPage subjects={subjects} />}
          {safePage === "exams" && <MockExamsPage exams={PREVIEW_EXAMS} subjects={subjects} />}
          {safePage === "users" && (
            <UsersPage
              currentUser={user}
              users={users}
              onUpdateUser={handleUpdateUser}
              onCreateUser={handleCreateUser}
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
