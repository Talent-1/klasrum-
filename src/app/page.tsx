"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import TeacherAssignments from "@/components/TeacherAssignments";
import TeacherWorkspace from "@/components/TeacherWorkspace";
import TeacherResults from "@/components/TeacherResults";
import ReportCards from "@/components/ReportCards";
import Departments from "@/components/Departments";
import {
  BookOpen, Users, GraduationCap, ClipboardCheck, ChartNoAxesCombined,
  Settings, Search, Bell, ChevronDown, Plus, ShieldCheck, Menu, X,
  CheckCircle2, School, LogOut, Pencil, UserPlus, RefreshCw, AlertCircle,
  UserCheck, UserX, Eye, EyeOff, Copy
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Role = "Admin" | "Teacher" | "Student";
type WorkspaceIdentity = {
  userId: string;
  fullName: string;
  email: string;
  role: Role;
  schoolId: string;
  schoolName: string;
  schoolSlug: string;
  logoUrl: string | null;
};
type ClassRecord = {
  id: string;
  school_id: string;
  name: string;
  arm: string;
  level_order: number | null;
};
type SubjectRecord = { id: string; school_id: string; name: string; short_code: string | null; is_active: boolean };
type StaffRecord = { id: string; full_name: string; email: string | null; is_active: boolean; role: string };
type GradingScale = { id: string; school_id: string; name: string; ca_max: number; exam_max: number; is_default: boolean };
type GradeBandDraft = { grade: string; remark: string; min_score: string; max_score: string };
type StudentRecord = {
  id: string;
  school_id: string;
  class_id: string;
  admission_number: string;
  full_name: string;
  gender: string | null;
  date_of_birth: string | null;
  admitted_on: string | null;
  is_active: boolean;
};
type AcademicSession = { id: string; school_id: string; name: string; starts_on: string | null; ends_on: string | null; is_current: boolean };
type AcademicTerm = { id: string; school_id: string; session_id: string; term_name: string; starts_on: string | null; ends_on: string | null; status: "draft" | "open" | "published" | "closed" };
type ClassForm = { name: string; arm: string; level_order: string };
type StudentForm = {
  admission_number: string;
  full_name: string;
  class_id: string;
  gender: string;
  date_of_birth: string;
  admitted_on: string;
};

const nav = [
  ["Overview", ChartNoAxesCombined],
  ["Classes & Students", Users],
  ["Subjects", BookOpen],
  ["Departments", School],
  ["Staff Management", UserPlus],
  ["Grading Configuration", ChartNoAxesCombined],
  ["Teacher Assignments", GraduationCap],
  ["Attendance", ClipboardCheck],
  ["Results & Publishing", BookOpen],
  ["Broadsheet", GraduationCap],
  ["Scratch Cards", ShieldCheck],
  ["School Settings", Settings],
] as const;

const roleLabel = (value: string): Role =>
  value === "admin" ? "Admin" : value === "teacher" ? "Teacher" : "Student";

const schoolInitials = (name: string) =>
  name.split(",")[0].split(/\s+/).filter(Boolean).slice(0, 3)
    .map((word) => word[0]).join("").toUpperCase() || "S";

const personInitials = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((word) => word[0]).join("").toUpperCase() || "U";

const emptyClassForm: ClassForm = { name: "", arm: "", level_order: "" };
const emptyStudentForm: StudentForm = {
  admission_number: "", full_name: "", class_id: "", gender: "",
  date_of_birth: "", admitted_on: new Date().toISOString().slice(0, 10),
};

export default function Home() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [identity, setIdentity] = useState<WorkspaceIdentity | null>(null);
  const [identityLoading, setIdentityLoading] = useState(true);
  const [identityError, setIdentityError] = useState("");
  const [active, setActive] = useState("Overview");
  const [mobile, setMobile] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [staff, setStaff] = useState<StaffRecord[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffError, setStaffError] = useState("");
  const [staffNotice, setStaffNotice] = useState("");
  const [staffSearch, setStaffSearch] = useState("");
  const [showStaffForm, setShowStaffForm] = useState(false);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [savingStaff, setSavingStaff] = useState(false);
  const [issuedCredentials, setIssuedCredentials] = useState<{ fullName: string; email: string; password: string } | null>(null);
  const [showIssuedPassword, setShowIssuedPassword] = useState(false);
  const [copyNotice, setCopyNotice] = useState("");
  const [gradingScales, setGradingScales] = useState<GradingScale[]>([]);
  const [gradingBands, setGradingBands] = useState<Record<string, GradeBandDraft[]>>({});
  const [gradingLoading, setGradingLoading] = useState(false);
  const [gradingError, setGradingError] = useState("");
  const [gradingNotice, setGradingNotice] = useState("");
  const [showGradingForm, setShowGradingForm] = useState(false);
  const [gradingName, setGradingName] = useState("Standard 100-point scale");
  const [caMaximum, setCaMaximum] = useState("30");
  const [examMaximum, setExamMaximum] = useState("70");
  const [makeGradingDefault, setMakeGradingDefault] = useState(true);
  const [gradeBandDrafts, setGradeBandDrafts] = useState<GradeBandDraft[]>([
    { grade: "F", remark: "Fail", min_score: "0", max_score: "45" },
    { grade: "E", remark: "Pass", min_score: "45", max_score: "50" },
    { grade: "D", remark: "Fair", min_score: "50", max_score: "60" },
    { grade: "C", remark: "Good", min_score: "60", max_score: "70" },
    { grade: "B", remark: "Very Good", min_score: "70", max_score: "75" },
    { grade: "A", remark: "Excellent", min_score: "75", max_score: "100" },
  ]);
  const [savingGrading, setSavingGrading] = useState(false);
  const [subjectsLoading, setSubjectsLoading] = useState(false);
  const [subjectsError, setSubjectsError] = useState("");
  const [subjectNotice, setSubjectNotice] = useState("");
  const [subjectSearch, setSubjectSearch] = useState("");
  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectRecord | null>(null);
  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [savingSubject, setSavingSubject] = useState(false);
  const [changingSubject, setChangingSubject] = useState<string | null>(null);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsError, setRecordsError] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("all");
  const [search, setSearch] = useState("");
  const [showClassForm, setShowClassForm] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRecord | null>(null);
  const [classForm, setClassForm] = useState<ClassForm>(emptyClassForm);
  const [savingClass, setSavingClass] = useState(false);
  const [showStudentForm, setShowStudentForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [studentForm, setStudentForm] = useState<StudentForm>(emptyStudentForm);
  const [savingStudent, setSavingStudent] = useState(false);
  const [savingStudentStatus, setSavingStudentStatus] = useState<string | null>(null);
  const [academicSessions, setAcademicSessions] = useState<AcademicSession[]>([]);
  const [academicTerms, setAcademicTerms] = useState<AcademicTerm[]>([]);
  const [academicLoading, setAcademicLoading] = useState(false);
  const [academicError, setAcademicError] = useState("");
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [sessionName, setSessionName] = useState("");
  const [sessionStarts, setSessionStarts] = useState("");
  const [sessionEnds, setSessionEnds] = useState("");
  const [makeCurrent, setMakeCurrent] = useState(true);
  const [savingAcademic, setSavingAcademic] = useState(false);
  const [termDateDrafts, setTermDateDrafts] = useState<Record<string, { starts: string; ends: string }>>({});
  const [sessionDrafts, setSessionDrafts] = useState<Record<string, { name: string; starts: string; ends: string }>>({});
  const [isFormTeacher, setIsFormTeacher] = useState(false);

  const flash = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 4000);
  }, []);

  const loadWorkspace = useCallback(async () => {
    try {
      setIdentityLoading(true);
      setIdentityError("");
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) {
        router.replace("/login");
        return;
      }
      if (user.app_metadata?.must_change_password === true) {
        router.replace("/change-password");
        return;
      }

      const trustedSchoolId = String(user.app_metadata?.school_id || "");
      const trustedRole = String(user.app_metadata?.role || "").toLowerCase();
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id,full_name,email,role,school_id")
        .eq("id", user.id)
        .single();
      if (profileError) throw profileError;
      if (!profile?.school_id) throw new Error("Your profile has no school assignment. Please contact your school administrator.");

      const profileRole = String(profile.role || "").toLowerCase();
      if (!["admin", "teacher", "student"].includes(profileRole)) {
        throw new Error("Your account has an unsupported role.");
      }
      if (trustedSchoolId && trustedSchoolId !== profile.school_id) {
        throw new Error("Your account and profile school assignments do not match.");
      }
      if (trustedRole && trustedRole !== profileRole) {
        throw new Error("Your account role and profile role do not match.");
      }

      const { data: school, error: schoolError } = await supabase
        .from("schools")
        .select("id,name,slug,logo_url")
        .eq("id", profile.school_id)
        .single();
      if (schoolError) throw schoolError;
      if (!school) throw new Error("The school linked to your account could not be found.");

      setIdentity({
        userId: user.id,
        fullName: String(profile.full_name || user.email || "School user"),
        email: String(profile.email || user.email || ""),
        role: roleLabel(profileRole),
        schoolId: school.id,
        schoolName: school.name,
        schoolSlug: school.slug,
        logoUrl: school.logo_url || null,
      });
    } catch (error: unknown) {
      setIdentityError(error instanceof Error ? error.message : "Unable to load your school workspace.");
    } finally {
      setIdentityLoading(false);
    }
  }, [router, supabase]);

  const loadSchoolRecords = useCallback(async (schoolId: string) => {
    setRecordsLoading(true);
    setRecordsError("");
    try {
      const [classResult, studentResult] = await Promise.all([
        supabase.from("classes")
          .select("id,school_id,name,arm,level_order")
          .eq("school_id", schoolId)
          .order("level_order", { ascending: true, nullsFirst: false })
          .order("name", { ascending: true })
          .order("arm", { ascending: true }),
        supabase.from("students")
          .select("id,school_id,class_id,admission_number,full_name,gender,date_of_birth,admitted_on,is_active")
          .eq("school_id", schoolId)
          .order("full_name", { ascending: true }),
      ]);
      if (classResult.error) throw classResult.error;
      if (studentResult.error) throw studentResult.error;
      setClasses((classResult.data || []) as ClassRecord[]);
      setStudents((studentResult.data || []) as StudentRecord[]);
    } catch (error: unknown) {
      setRecordsError(error instanceof Error ? error.message : "Unable to load classes and students.");
    } finally {
      setRecordsLoading(false);
    }
  }, [supabase]);

  useEffect(() => { void loadWorkspace(); }, [loadWorkspace]);

  useEffect(() => {
    if (identity?.schoolId) void loadSchoolRecords(identity.schoolId);
  }, [identity?.schoolId, loadSchoolRecords]);

  useEffect(() => {
    let active = true;
    const checkFormTeacher = async () => {
      if (!identity || identity.role !== "Teacher") { setIsFormTeacher(false); return; }
      const { data, error } = await supabase.from("teacher_assignments").select("id")
        .eq("school_id", identity.schoolId).eq("teacher_id", identity.userId).eq("is_form_teacher", true).limit(1);
      if (active) setIsFormTeacher(!error && Boolean(data?.length));
    };
    void checkFormTeacher();
    return () => { active = false; };
  }, [identity, supabase]);

  const loadStaff = useCallback(async (schoolId: string) => {
    setStaffLoading(true); setStaffError("");
    try {
      const { data, error } = await supabase.from("profiles")
        .select("id,full_name,email,is_active,role")
        .eq("school_id", schoolId).eq("role", "teacher")
        .order("full_name", { ascending: true });
      if (error) throw error;
      setStaff((data || []) as StaffRecord[]);
    } catch (error: unknown) {
      setStaffError(error instanceof Error ? error.message : "Unable to load teacher accounts.");
    } finally { setStaffLoading(false); }
  }, [supabase]);

  useEffect(() => {
    if (identity?.schoolId && active === "Staff Management") void loadStaff(identity.schoolId);
  }, [identity?.schoolId, active, loadStaff]);

  const createTeacherAccount = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!identity || identity.role !== "Admin") return;
    const fullName = staffName.trim();
    const email = staffEmail.trim().toLowerCase();
    if (!fullName || !email) { setStaffError("Enter the teacher's full name and email address."); return; }
    setSavingStaff(true); setStaffError(""); setStaffNotice(""); setIssuedCredentials(null);
    try {
      const response = await fetch("/api/staff", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to create teacher account.");
      setIssuedCredentials({ fullName: result.teacher.full_name, email: result.teacher.email, password: result.temporaryPassword });
      setShowIssuedPassword(false); setStaffName(""); setStaffEmail(""); setShowStaffForm(false);
      setStaffNotice("Teacher account created. Save or copy the temporary password now; it will not be shown again.");
      await loadStaff(identity.schoolId);
    } catch (error: unknown) {
      setStaffError(error instanceof Error ? error.message : "Unable to create teacher account.");
    } finally { setSavingStaff(false); }
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyNotice(`${label} copied.`);
      window.setTimeout(() => setCopyNotice(""), 2500);
    } catch { setCopyNotice("Clipboard access was unavailable. Select and copy the text manually."); }
  };


  const loadSubjects = useCallback(async (schoolId: string) => {
    setSubjectsLoading(true); setSubjectsError("");
    try {
      const { data, error } = await supabase.from("subjects")
        .select("id,school_id,name,short_code,is_active")
        .eq("school_id", schoolId).order("name", { ascending: true });
      if (error) throw error;
      setSubjects((data || []) as SubjectRecord[]);
    } catch (error: unknown) {
      setSubjectsError(error instanceof Error ? error.message : "Unable to load subjects.");
    } finally { setSubjectsLoading(false); }
  }, [supabase]);

  useEffect(() => {
    if (identity?.schoolId && active === "Subjects") void loadSubjects(identity.schoolId);
  }, [identity?.schoolId, active, loadSubjects]);

  const openSubjectForm = (subject?: SubjectRecord) => {
    setEditingSubject(subject || null);
    setSubjectName(subject?.name || "");
    setSubjectCode(subject?.short_code || "");
    setSubjectsError(""); setShowSubjectForm(true);
  };

  const saveSubject = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!identity || identity.role !== "Admin") return;
    const name = subjectName.trim();
    const short_code = subjectCode.trim().toUpperCase() || null;
    if (!name) { setSubjectsError("Enter a subject name."); return; }
    setSavingSubject(true); setSubjectsError(""); setSubjectNotice("");
    try {
      const payload = { name, short_code };
      const result = editingSubject
        ? await supabase.from("subjects").update(payload).eq("id", editingSubject.id).eq("school_id", identity.schoolId)
        : await supabase.from("subjects").insert({ ...payload, school_id: identity.schoolId, is_active: true });
      if (result.error) {
        if (result.error.code === "23505") throw new Error("A subject with that name or short code already exists in this school.");
        throw result.error;
      }
      setShowSubjectForm(false); setEditingSubject(null); setSubjectName(""); setSubjectCode("");
      await loadSubjects(identity.schoolId);
      setSubjectNotice(editingSubject ? "Subject updated successfully." : "Subject added successfully.");
    } catch (error: unknown) {
      setSubjectsError(error instanceof Error ? error.message : "Unable to save this subject.");
    } finally { setSavingSubject(false); }
  };

  const toggleSubjectStatus = async (subject: SubjectRecord) => {
    if (!identity || identity.role !== "Admin") return;
    setChangingSubject(subject.id); setSubjectsError(""); setSubjectNotice("");
    try {
      const { error } = await supabase.from("subjects").update({ is_active: !subject.is_active })
        .eq("id", subject.id).eq("school_id", identity.schoolId);
      if (error) throw error;
      await loadSubjects(identity.schoolId);
      setSubjectNotice(subject.is_active ? "Subject deactivated." : "Subject reactivated.");
    } catch (error: unknown) {
      setSubjectsError(error instanceof Error ? error.message : "Unable to update subject status.");
    } finally { setChangingSubject(null); }
  };

  const loadGradingSettings = useCallback(async (schoolId: string) => {
    setGradingLoading(true); setGradingError("");
    try {
      const { data: scales, error: scalesError } = await supabase.from("grading_scales")
        .select("id,school_id,name,ca_max,exam_max,is_default")
        .eq("school_id", schoolId).order("created_at", { ascending: true });
      if (scalesError) throw scalesError;
      const rows = (scales || []) as GradingScale[];
      setGradingScales(rows);
      if (rows.length) {
        const { data: bands, error: bandsError } = await supabase.from("grade_bands")
          .select("id,school_id,grading_scale_id,grade,remark,min_score,max_score")
          .eq("school_id", schoolId).order("min_score", { ascending: true });
        if (bandsError) throw bandsError;
        const grouped: Record<string, GradeBandDraft[]> = {};
        for (const band of bands || []) {
          const key = String(band.grading_scale_id);
          (grouped[key] ||= []).push({ grade: String(band.grade), remark: String(band.remark || ""), min_score: String(band.min_score), max_score: String(band.max_score) });
        }
        setGradingBands(grouped);
      } else setGradingBands({});
    } catch (error: unknown) {
      setGradingError(error instanceof Error ? error.message : "Unable to load grading configuration.");
    } finally { setGradingLoading(false); }
  }, [supabase]);

  useEffect(() => {
    if (identity?.schoolId && active === "Grading Configuration") void loadGradingSettings(identity.schoolId);
  }, [identity?.schoolId, active, loadGradingSettings]);

  const updateGradeBand = (index: number, field: keyof GradeBandDraft, value: string) => {
    setGradeBandDrafts((current) => current.map((band, i) => i === index ? { ...band, [field]: value } : band));
  };

  const addGradeBand = () => setGradeBandDrafts((current) => [...current, { grade: "", remark: "", min_score: "", max_score: "" }]);
  const removeGradeBand = (index: number) => setGradeBandDrafts((current) => current.filter((_, i) => i !== index));

  const createGradingScale = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!identity || identity.role !== "Admin") return;
    const ca = Number(caMaximum), exam = Number(examMaximum), total = ca + exam;
    if (!gradingName.trim()) { setGradingError("Enter a name for this grading scale."); return; }
    if (!Number.isFinite(ca) || !Number.isFinite(exam) || ca <= 0 || exam <= 0) { setGradingError("CA and examination maximum scores must both be greater than zero."); return; }
    if (gradeBandDrafts.length < 2) { setGradingError("Add at least two grade bands."); return; }
    const bands = gradeBandDrafts.map((band) => ({ grade: band.grade.trim(), remark: band.remark.trim(), min_score: Number(band.min_score), max_score: Number(band.max_score) }));
    if (bands.some((band) => !band.grade || !band.remark || !Number.isFinite(band.min_score) || !Number.isFinite(band.max_score))) { setGradingError("Complete every grade, remark, minimum and maximum score."); return; }
    const ordered = [...bands].sort((a, b) => a.min_score - b.min_score);
    if (ordered[0].min_score !== 0 || ordered[ordered.length - 1].max_score !== total) { setGradingError(`Grade bands must begin at 0 and end at ${total} (CA + examination maximum).`); return; }
    for (let i = 0; i < ordered.length; i++) {
      if (ordered[i].min_score < 0 || ordered[i].max_score <= ordered[i].min_score || ordered[i].max_score > total) { setGradingError("Each band must have a valid range within the total score."); return; }
      if (i > 0 && ordered[i - 1].max_score !== ordered[i].min_score) { setGradingError("Grade bands must be continuous: no gaps or overlaps are allowed."); return; }
    }
    if (new Set(bands.map((band) => band.grade.toUpperCase())).size !== bands.length) { setGradingError("Each grade label must be unique."); return; }
    setSavingGrading(true); setGradingError(""); setGradingNotice("");
    try {
      const { error } = await supabase.rpc("create_grading_scale", {
        p_name: gradingName.trim(), p_ca_max: ca, p_exam_max: exam,
        p_bands: ordered, p_make_default: makeGradingDefault || gradingScales.length === 0,
      });
      if (error) throw error;
      setShowGradingForm(false);
      setGradingNotice("Grading scale created successfully. It is ready for use in result calculations.");
      await loadGradingSettings(identity.schoolId);
    } catch (error: unknown) {
      setGradingError(error instanceof Error ? error.message : "Unable to create grading scale.");
    } finally { setSavingGrading(false); }
  };

  const loadAcademicSettings = useCallback(async (schoolId: string) => {
    setAcademicLoading(true);
    setAcademicError("");
    try {
      const [sessionsResult, termsResult] = await Promise.all([
        supabase.from("academic_sessions").select("id,school_id,name,starts_on,ends_on,is_current").eq("school_id", schoolId).order("starts_on", { ascending: false, nullsFirst: false }).order("name", { ascending: false }),
        supabase.from("academic_terms").select("id,school_id,session_id,term_name,starts_on,ends_on,status").eq("school_id", schoolId),
      ]);
      if (sessionsResult.error) throw sessionsResult.error;
      if (termsResult.error) throw termsResult.error;
      const sessions = (sessionsResult.data || []) as AcademicSession[];
      const terms = (termsResult.data || []) as AcademicTerm[];
      setAcademicSessions(sessions);
      setSessionDrafts(Object.fromEntries(sessions.map((session) => [session.id, { name: session.name, starts: session.starts_on || "", ends: session.ends_on || "" }])));
      setAcademicTerms(terms);
      setTermDateDrafts(Object.fromEntries(terms.map((term) => [term.id, { starts: term.starts_on || "", ends: term.ends_on || "" }])));
    } catch (error: unknown) {
      setAcademicError(error instanceof Error ? error.message : "Unable to load academic settings.");
    } finally {
      setAcademicLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    if (identity?.schoolId && active === "School Settings") void loadAcademicSettings(identity.schoolId);
  }, [identity?.schoolId, active, loadAcademicSettings]);

  const createAcademicSession = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!identity) return;
    if (!sessionName.trim()) { setAcademicError("Enter an academic session name."); return; }
    if (sessionStarts && sessionEnds && sessionStarts > sessionEnds) { setAcademicError("Session start date cannot be after its end date."); return; }
    setSavingAcademic(true); setAcademicError("");
    try {
      const { error } = await supabase.rpc("create_academic_session", {
        p_name: sessionName.trim(), p_starts_on: sessionStarts || null,
        p_ends_on: sessionEnds || null, p_make_current: makeCurrent,
      });
      if (error) throw error;
      setShowSessionForm(false); setSessionName(""); setSessionStarts(""); setSessionEnds(""); setMakeCurrent(true);
      await loadAcademicSettings(identity.schoolId);
      flash("Academic session created with First, Second and Third Terms.");
    } catch (error: unknown) {
      setAcademicError(error instanceof Error ? error.message : "Unable to create academic session.");
    } finally { setSavingAcademic(false); }
  };

  const setCurrentSession = async (sessionId: string) => {
    if (!identity) return;
    setSavingAcademic(true); setAcademicError("");
    try {
      const { error } = await supabase.rpc("set_current_academic_session", { p_session_id: sessionId });
      if (error) throw error;
      await loadAcademicSettings(identity.schoolId);
      flash("Current academic session updated.");
    } catch (error: unknown) { setAcademicError(error instanceof Error ? error.message : "Unable to change current session."); }
    finally { setSavingAcademic(false); }
  };

  const saveSessionDetails = async (session: AcademicSession) => {
    if (!identity) return;
    const draft = sessionDrafts[session.id] || { name: session.name, starts: session.starts_on || "", ends: session.ends_on || "" };
    if (!draft.name.trim()) { setAcademicError("Session name is required."); return; }
    if (draft.starts && draft.ends && draft.starts > draft.ends) { setAcademicError("Session start date cannot be after its end date."); return; }
    setSavingAcademic(true); setAcademicError("");
    try {
      const { error } = await supabase.rpc("update_academic_session", {
        p_session_id: session.id, p_name: draft.name.trim(),
        p_starts_on: draft.starts || null, p_ends_on: draft.ends || null,
      });
      if (error) throw error;
      await loadAcademicSettings(identity.schoolId);
      flash("Academic session details saved.");
    } catch (error: unknown) { setAcademicError(error instanceof Error ? error.message : "Unable to save session details."); }
    finally { setSavingAcademic(false); }
  };

  const saveTermDates = async (term: AcademicTerm) => {
    if (!identity) return;
    const dates = termDateDrafts[term.id] || { starts: "", ends: "" };
    if (dates.starts && dates.ends && dates.starts > dates.ends) { setAcademicError("Term start date cannot be after its closing date."); return; }
    setSavingAcademic(true); setAcademicError("");
    try {
      const { error } = await supabase.rpc("update_academic_term_dates", {
        p_term_id: term.id, p_starts_on: dates.starts || null, p_ends_on: dates.ends || null,
      });
      if (error) throw error;
      await loadAcademicSettings(identity.schoolId);
      flash(`${term.term_name} dates saved.`);
    } catch (error: unknown) { setAcademicError(error instanceof Error ? error.message : "Unable to save term dates."); }
    finally { setSavingAcademic(false); }
  };

  const activateTerm = async (term: AcademicTerm) => {
    if (!identity) return;
    let reason: string | null = null;
    if (term.status === "closed" || term.status === "published") {
      reason = window.prompt(`This term is ${term.status}. Enter a reason for reopening it:`)?.trim() || null;
      if (!reason) return;
    }
    setSavingAcademic(true); setAcademicError("");
    try {
      const { error } = await supabase.rpc("activate_academic_term", { p_term_id: term.id, p_reason: reason });
      if (error) throw error;
      await loadAcademicSettings(identity.schoolId);
      flash(`${term.term_name} is now the active term.`);
    } catch (error: unknown) { setAcademicError(error instanceof Error ? error.message : "Unable to activate this term."); }
    finally { setSavingAcademic(false); }
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setErrorMessage(`Sign out failed: ${error.message}`);
      return;
    }
    router.replace("/login");
    router.refresh();
  };

  const startNewClass = () => {
    setEditingClass(null);
    setClassForm(emptyClassForm);
    setShowClassForm(true);
    setErrorMessage("");
  };

  const startEditClass = (item: ClassRecord) => {
    setEditingClass(item);
    setClassForm({
      name: item.name,
      arm: item.arm || "",
      level_order: item.level_order === null ? "" : String(item.level_order),
    });
    setShowClassForm(true);
    setErrorMessage("");
  };

  const saveClass = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!identity) return;
    const name = classForm.name.trim();
    const arm = classForm.arm.trim();
    if (!name) {
      setErrorMessage("Enter a class name.");
      return;
    }
    setSavingClass(true);
    setErrorMessage("");
    try {
      const payload = {
        name,
        arm,
        level_order: classForm.level_order.trim() === "" ? null : Number(classForm.level_order),
      };
      const result = editingClass
        ? await supabase.from("classes").update(payload)
            .eq("id", editingClass.id).eq("school_id", identity.schoolId)
        : await supabase.from("classes").insert({ ...payload, school_id: identity.schoolId });
      if (result.error) {
        if (result.error.code === "23505") throw new Error("That class and arm already exists in this school.");
        throw result.error;
      }
      setShowClassForm(false);
      setEditingClass(null);
      setClassForm(emptyClassForm);
      await loadSchoolRecords(identity.schoolId);
      flash(editingClass ? "Class updated successfully." : "Class created successfully.");
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to save this class.");
    } finally {
      setSavingClass(false);
    }
  };

  const startNewStudent = () => {
    setEditingStudent(null);
    setStudentForm({
      ...emptyStudentForm,
      class_id: selectedClassId === "all" ? (classes[0]?.id || "") : selectedClassId,
    });
    setShowStudentForm(true);
    setErrorMessage("");
  };

  const startEditStudent = (student: StudentRecord) => {
    setEditingStudent(student);
    setStudentForm({
      admission_number: student.admission_number,
      full_name: student.full_name,
      class_id: student.class_id,
      gender: student.gender || "",
      date_of_birth: student.date_of_birth || "",
      admitted_on: student.admitted_on || "",
    });
    setShowStudentForm(true);
    setErrorMessage("");
  };

  const saveStudent = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!identity) return;
    if (!studentForm.class_id) {
      setErrorMessage("Create a class before registering a student.");
      return;
    }
    if (!studentForm.full_name.trim() || !studentForm.admission_number.trim()) {
      setErrorMessage("Student name and admission number are required.");
      return;
    }
    const chosenClass = classes.find((item) => item.id === studentForm.class_id);
    if (!chosenClass || chosenClass.school_id !== identity.schoolId) {
      setErrorMessage("Choose a valid class belonging to this school.");
      return;
    }

    setSavingStudent(true);
    setErrorMessage("");
    try {
      const payload = {
        class_id: studentForm.class_id,
        admission_number: studentForm.admission_number.trim(),
        full_name: studentForm.full_name.trim(),
        gender: studentForm.gender || null,
        date_of_birth: studentForm.date_of_birth || null,
        admitted_on: studentForm.admitted_on || null,
      };
      const result = editingStudent
        ? await supabase.from("students").update(payload)
            .eq("id", editingStudent.id).eq("school_id", identity.schoolId)
        : await supabase.from("students").insert({ ...payload, school_id: identity.schoolId });
      if (result.error) {
        if (result.error.code === "23505") throw new Error("That admission number is already in use in this school.");
        throw result.error;
      }
      setShowStudentForm(false);
      setEditingStudent(null);
      setStudentForm(emptyStudentForm);
      await loadSchoolRecords(identity.schoolId);
      flash(editingStudent ? "Student record updated." : "Student registered successfully.");
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to save this student.");
    } finally {
      setSavingStudent(false);
    }
  };

  const toggleStudentStatus = async (student: StudentRecord) => {
    if (!identity) return;
    setSavingStudentStatus(student.id);
    setErrorMessage("");
    try {
      const { error } = await supabase.from("students")
        .update({ is_active: !student.is_active })
        .eq("id", student.id)
        .eq("school_id", identity.schoolId);
      if (error) throw error;
      await loadSchoolRecords(identity.schoolId);
      flash(student.is_active ? "Student deactivated." : "Student reactivated.");
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to update student status.");
    } finally {
      setSavingStudentStatus(null);
    }
  };

  const selectedClass = classes.find((item) => item.id === selectedClassId);
  const filteredStudents = students.filter((student) => {
    const matchesClass = selectedClassId === "all" || student.class_id === selectedClassId;
    const term = search.trim().toLowerCase();
    const matchesSearch = !term ||
      student.full_name.toLowerCase().includes(term) ||
      student.admission_number.toLowerCase().includes(term);
    return matchesClass && matchesSearch;
  });
  const classStudentCount = (classId: string) => students.filter((student) => student.class_id === classId).length;
  const activeStudents = students.filter((student) => student.is_active).length;
  const navItems = identity?.role === "Admin" ? nav :
    identity?.role === "Teacher"
      ? ([ ["Overview", ChartNoAxesCombined], ["Classes & Students", Users], ["My Teaching", GraduationCap], ["Attendance", ClipboardCheck], ...(isFormTeacher ? [["Broadsheet", BookOpen] as const] : []) ] as const)
      : [["Overview", ChartNoAxesCombined]] as const;
  const title = active === "Overview" ? "School overview" : active;

  if (identityLoading) {
    return <div className="min-h-screen grid place-items-center bg-slate-50 p-6">
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center max-w-sm w-full shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-[#3157d5] text-white grid place-items-center font-black text-xl mx-auto">K</div>
        <h1 className="font-bold mt-4">Loading your Klasrum workspace</h1>
        <p className="text-sm text-slate-500 mt-2">Verifying your account and school...</p>
      </div>
    </div>;
  }

  if (identityError || !identity) {
    return <div className="min-h-screen grid place-items-center bg-slate-50 p-6">
      <div className="rounded-2xl bg-white border border-slate-200 p-8 max-w-md w-full shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 grid place-items-center mx-auto"><ShieldCheck size={23} /></div>
        <h1 className="font-bold text-lg text-center mt-4">Workspace could not be loaded</h1>
        <p className="text-sm text-slate-500 text-center mt-2">{identityError || "Your school account could not be verified."}</p>
        <div className="flex gap-2 mt-6">
          <button className="btn btn-primary flex-1" onClick={() => void loadWorkspace()}>Try again</button>
          <button className="btn btn-light flex-1" onClick={signOut}>Sign out</button>
        </div>
      </div>
    </div>;
  }

  return <div className="min-h-screen flex bg-slate-50">
    <aside className={`${mobile ? "fixed inset-y-0 left-0 z-40" : "hidden"} lg:flex w-[250px] shrink-0 bg-[#17233b] text-white flex-col`}>
      <div className="px-6 py-6 flex items-center gap-3 border-b border-white/10">
        <div className="w-10 h-10 rounded-xl bg-[#3157d5] grid place-items-center font-black text-xl">K</div>
        <div><div className="font-black tracking-wide text-lg">klasrum</div><div className="text-[10px] text-slate-400 tracking-[.18em] uppercase">School, in sync</div></div>
        <button className="lg:hidden ml-auto" onClick={() => setMobile(false)} aria-label="Close menu"><X size={18} /></button>
      </div>
      <div className="px-5 py-5">
        <div className="text-[10px] text-slate-400 uppercase tracking-widest mb-2">Workspace</div>
        <div className="rounded-xl bg-white/8 border border-white/10 p-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#dce8ff] text-[#3157d5] grid place-items-center overflow-hidden shrink-0">
            {identity.logoUrl && !logoFailed
              ? <img src={identity.logoUrl} alt={`${identity.schoolName} logo`} className="w-full h-full object-contain" onError={() => setLogoFailed(true)} />
              : <span className="text-[11px] font-black">{schoolInitials(identity.schoolName)}</span>}
          </div>
          <div className="min-w-0"><div className="text-sm font-bold truncate">{identity.schoolName}</div><div className="text-[10px] text-slate-400">{identity.schoolSlug}</div></div>
          <ChevronDown size={14} className="ml-auto text-slate-400" />
        </div>
      </div>
      <nav className="px-3 space-y-1 flex-1">
        {navItems.map(([label, Icon]) => <button key={label} onClick={() => { setActive(label); setMobile(false); }}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm text-left ${active === label ? "bg-[#3157d5] text-white shadow-lg shadow-blue-950/30" : "text-slate-300 hover:bg-white/8"}`}>
          <Icon size={17} />{label}
        </button>)}
      </nav>
      <div className="p-4">
        <div className="rounded-xl bg-white/6 p-3 text-xs text-slate-300">
          <div className="flex items-center gap-2 mb-1"><ShieldCheck size={15} className="text-emerald-300" />Secure workspace</div>
          <p className="text-[10px] text-slate-500 leading-relaxed">School data is isolated by tenant-level access policies.</p>
        </div>
        <button onClick={signOut} className="w-full flex items-center gap-3 px-4 py-3 mt-3 text-sm text-slate-400 hover:text-white"><LogOut size={16} /> Sign out</button>
      </div>
    </aside>

    {mobile && <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={() => setMobile(false)} />}

    <main className="flex-1 min-w-0">
      <header className="h-[76px] bg-white border-b border-slate-200/70 px-4 md:px-8 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <button className="lg:hidden p-2 rounded-lg bg-slate-100" onClick={() => setMobile(true)} aria-label="Open menu"><Menu size={19} /></button>
          <div><div className="text-xs text-slate-400">{identity.schoolName} / {identity.role}</div><h1 className="font-bold text-lg">{title}</h1></div>
        </div>
        <div className="flex items-center gap-2 md:gap-4">
          <div className="hidden md:flex items-center gap-2 bg-slate-100 rounded-xl px-3 py-2"><Search size={15} className="text-slate-400" /><span className="text-xs text-slate-500">School workspace</span></div>
          <button className="relative p-2 text-slate-500" aria-label="Notifications"><Bell size={19} /></button>
          <div className="h-9 w-9 rounded-full bg-[#e8edff] text-[#3157d5] grid place-items-center text-xs font-black">{personInitials(identity.fullName)}</div>
          <div className="hidden sm:block"><div className="text-xs font-bold">{identity.fullName}</div><div className="text-[10px] text-slate-400">{identity.role}</div></div>
        </div>
      </header>

      <div className="p-4 md:p-8 max-w-[1500px] mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div><h2 className="text-2xl font-black tracking-tight">Good day, {identity.fullName.split(" ")[0]}</h2>
            <p className="text-sm text-slate-500 mt-1">Manage your school workspace from one place.</p></div>
          <span className="pill bg-blue-50 text-blue-700">{identity.role}</span>
        </div>

        {notice && <div className="mb-4 p-3 rounded-xl bg-emerald-50 text-emerald-700 text-sm flex gap-2 items-center"><CheckCircle2 size={17} />{notice}</div>}
        {errorMessage && <div className="mb-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-sm flex gap-2 items-start"><AlertCircle size={17} className="shrink-0 mt-0.5" /><span>{errorMessage}</span><button className="ml-auto" onClick={() => setErrorMessage("")} aria-label="Dismiss error"><X size={16} /></button></div>}

        {active === "Overview" && <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <div className="card p-5"><div className="flex justify-between"><span className="text-sm text-slate-500">Classes</span><BookOpen className="text-[#3157d5]" /></div><div className="text-3xl font-black mt-3">{classes.length}</div><p className="text-xs text-slate-400 mt-1">Live records in {identity.schoolName}</p></div>
          <div className="card p-5"><div className="flex justify-between"><span className="text-sm text-slate-500">Registered students</span><Users className="text-[#3157d5]" /></div><div className="text-3xl font-black mt-3">{students.length}</div><p className="text-xs text-slate-400 mt-1">{activeStudents} active students</p></div>
          <div className="card p-5"><div className="flex justify-between"><span className="text-sm text-slate-500">Workspace</span><School className="text-[#3157d5]" /></div><div className="text-lg font-black mt-3">{identity.schoolName}</div><p className="text-xs text-slate-400 mt-1">Authenticated school account</p></div>
          <div className="card p-5 sm:col-span-2 xl:col-span-3"><h3 className="font-bold">Getting started</h3><p className="text-sm text-slate-500 mt-1">Begin by creating your school's classes, then register students into each class.</p><button className="btn btn-primary mt-4" onClick={() => setActive("Classes & Students")}><Users size={16} /> Open Classes & Students</button></div>
        </div>}

        {active === "Broadsheet" && (identity.role === "Admin" || (identity.role === "Teacher" && isFormTeacher)) && <TeacherResults schoolId={identity.schoolId} teacherId={identity.userId} role={identity.role} />}

        {active === "Classes & Students" && <section className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="card p-4"><p className="text-xs text-slate-500">Classes & arms</p><p className="text-2xl font-black mt-2">{classes.length}</p></div>
            <div className="card p-4"><p className="text-xs text-slate-500">All students</p><p className="text-2xl font-black mt-2">{students.length}</p></div>
            <div className="card p-4"><p className="text-xs text-slate-500">Active students</p><p className="text-2xl font-black mt-2">{activeStudents}</p></div>
            <div className="card p-4"><p className="text-xs text-slate-500">Inactive students</p><p className="text-2xl font-black mt-2">{students.length - activeStudents}</p></div>
          </div>

          <div className="card p-5">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
              <div><h3 className="font-bold text-lg">Classes</h3><p className="text-xs text-slate-400 mt-1">Create and maintain class groups for this school.</p></div>
              <div className="flex gap-2">
                <button className="btn btn-light" onClick={() => identity && void loadSchoolRecords(identity.schoolId)} disabled={recordsLoading}><RefreshCw size={15} /> Refresh</button>
                {identity.role === "Admin" && <button className="btn btn-primary" onClick={startNewClass}><Plus size={15} /> Add class</button>}
              </div>
            </div>

            {showClassForm && <form onSubmit={saveClass} className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 mb-5">
              <div className="flex justify-between items-center mb-3"><h4 className="font-bold">{editingClass ? "Edit class" : "Create class"}</h4><button type="button" onClick={() => setShowClassForm(false)} aria-label="Close class form"><X size={18} /></button></div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div><label className="label">Class name *</label><input className="field" required placeholder="e.g. JSS 1" value={classForm.name} onChange={(e) => setClassForm({ ...classForm, name: e.target.value })} /></div>
                <div><label className="label">Arm</label><input className="field" placeholder="e.g. A (leave blank if none)" value={classForm.arm} onChange={(e) => setClassForm({ ...classForm, arm: e.target.value })} /></div>
                <div><label className="label">Display order</label><input className="field" type="number" placeholder="e.g. 1" value={classForm.level_order} onChange={(e) => setClassForm({ ...classForm, level_order: e.target.value })} /></div>
              </div>
              <div className="flex gap-2 mt-4"><button className="btn btn-primary" type="submit" disabled={savingClass}>{savingClass ? "Saving..." : editingClass ? "Save changes" : "Create class"}</button><button className="btn btn-light" type="button" onClick={() => setShowClassForm(false)}>Cancel</button></div>
            </form>}

            {recordsError && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-sm mb-4">{recordsError}</div>}
            {recordsLoading ? <div className="py-10 text-center text-sm text-slate-400">Loading school records...</div> :
              classes.length === 0 ? <div className="py-10 text-center border border-dashed border-slate-200 rounded-2xl"><BookOpen className="mx-auto text-slate-300" size={30} /><h4 className="font-bold mt-3">No classes yet</h4><p className="text-sm text-slate-500 mt-1">Create your first class to begin registering students.</p>{identity.role === "Admin" && <button className="btn btn-primary mt-4" onClick={startNewClass}><Plus size={15} /> Create first class</button>}</div> :
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {classes.map((item) => <div className={`rounded-2xl border p-4 ${selectedClassId === item.id ? "border-blue-300 bg-blue-50/40" : "border-slate-200"}`} key={item.id}>
                  <div className="flex justify-between items-start gap-2"><div className="w-10 h-10 rounded-xl bg-blue-50 text-[#3157d5] grid place-items-center"><BookOpen size={19} /></div>{identity.role === "Admin" && <button className="p-2 rounded-lg hover:bg-slate-100 text-slate-500" onClick={() => startEditClass(item)} aria-label={`Edit ${item.name} ${item.arm}`}><Pencil size={15} /></button>}</div>
                  <h4 className="font-bold mt-3">{item.name}{item.arm ? ` ${item.arm}` : ""}</h4>
                  <p className="text-xs text-slate-500 mt-1">{classStudentCount(item.id)} student{classStudentCount(item.id) === 1 ? "" : "s"}</p>
                  <button className="text-xs text-[#3157d5] font-bold mt-4" onClick={() => setSelectedClassId(item.id)}>View students →</button>
                </div>)}
              </div>}
          </div>

          <div className="card p-5">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
              <div><h3 className="font-bold text-lg">Students</h3><p className="text-xs text-slate-400 mt-1">Register, search, edit and manage student records.</p></div>
              {identity.role === "Admin" && <button className="btn btn-primary" onClick={startNewStudent} disabled={classes.length === 0}><UserPlus size={15} /> Register student</button>}
            </div>

            {showStudentForm && <form onSubmit={saveStudent} className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 mb-5">
              <div className="flex justify-between items-center mb-3"><h4 className="font-bold">{editingStudent ? "Edit student record" : "Register new student"}</h4><button type="button" onClick={() => setShowStudentForm(false)} aria-label="Close student form"><X size={18} /></button></div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div><label className="label">Admission number *</label><input className="field" required value={studentForm.admission_number} onChange={(e) => setStudentForm({ ...studentForm, admission_number: e.target.value })} placeholder="e.g. BDA/2026/001" /></div>
                <div><label className="label">Full name *</label><input className="field" required value={studentForm.full_name} onChange={(e) => setStudentForm({ ...studentForm, full_name: e.target.value })} placeholder="Student's full name" /></div>
                <div><label className="label">Class *</label><select className="field" required value={studentForm.class_id} onChange={(e) => setStudentForm({ ...studentForm, class_id: e.target.value })}><option value="">Select class</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}{item.arm ? ` ${item.arm}` : ""}</option>)}</select></div>
                <div><label className="label">Gender</label><select className="field" value={studentForm.gender} onChange={(e) => setStudentForm({ ...studentForm, gender: e.target.value })}><option value="">Not specified</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select></div>
                <div><label className="label">Date of birth</label><input className="field" type="date" value={studentForm.date_of_birth} onChange={(e) => setStudentForm({ ...studentForm, date_of_birth: e.target.value })} /></div>
                <div><label className="label">Admission date</label><input className="field" type="date" value={studentForm.admitted_on} onChange={(e) => setStudentForm({ ...studentForm, admitted_on: e.target.value })} /></div>
              </div>
              <div className="flex gap-2 mt-4"><button className="btn btn-primary" type="submit" disabled={savingStudent}>{savingStudent ? "Saving..." : editingStudent ? "Save changes" : "Register student"}</button><button className="btn btn-light" type="button" onClick={() => setShowStudentForm(false)}>Cancel</button></div>
            </form>}

            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <div className="relative flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input className="field pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by student name or admission number" /></div>
              <select className="field sm:!w-56" value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)}><option value="all">All classes</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}{item.arm ? ` ${item.arm}` : ""}</option>)}</select>
            </div>

            {recordsLoading ? <div className="py-8 text-center text-sm text-slate-400">Loading students...</div> :
              students.length === 0 ? <div className="py-10 text-center border border-dashed border-slate-200 rounded-2xl"><Users className="mx-auto text-slate-300" size={30} /><h4 className="font-bold mt-3">No students registered</h4><p className="text-sm text-slate-500 mt-1">Once you create classes, you can register students here.</p></div> :
              filteredStudents.length === 0 ? <div className="py-8 text-center text-sm text-slate-500">No students match this search or class filter.</div> :
              <div className="overflow-x-auto">
                <table className="table w-full">
                  <thead><tr><th>Student</th><th>Admission no.</th><th>Class</th><th>Gender</th><th>Status</th></tr></thead>
                  <tbody>{filteredStudents.map((student) => {
                    const studentClass = classes.find((item) => item.id === student.class_id);
                    return <tr key={student.id}>
                      <td className="font-semibold">{student.full_name}</td>
                      <td className="text-slate-500">{student.admission_number}</td>
                      <td>{studentClass ? `${studentClass.name}${studentClass.arm ? ` ${studentClass.arm}` : ""}` : "—"}</td>
                      <td>{student.gender || "—"}</td>
                      <td><span className={`pill ${student.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{student.is_active ? "Active" : "Inactive"}</span></td>
                      {identity.role === "Admin" && <td><div className="flex items-center gap-1">
                        <button className="p-2 rounded-lg text-slate-500 hover:bg-slate-100" onClick={() => startEditStudent(student)} aria-label={`Edit ${student.full_name}`}><Pencil size={15} /></button>
                        <button className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-50" disabled={savingStudentStatus === student.id} onClick={() => void toggleStudentStatus(student)} aria-label={student.is_active ? `Deactivate ${student.full_name}` : `Reactivate ${student.full_name}`}>
                          {student.is_active ? <UserX size={15} /> : <UserCheck size={15} />}
                        </button>
                      </div></td>}
                    </tr>;
                  })}</tbody>
                </table>
                <p className="text-xs text-slate-400 mt-3">Showing {filteredStudents.length} of {students.length} student records.</p>
              </div>}
          </div>
        </section>}

        {active === "Subjects" && <section className="space-y-5">
          <div className="card p-5 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="text-lg font-bold">Subject management</h3><p className="text-sm text-slate-500 mt-1">Create and maintain the subjects offered by {identity.schoolName}.</p></div>
              <div className="flex gap-2">
                <button className="btn btn-light" onClick={() => void loadSubjects(identity.schoolId)} disabled={subjectsLoading}><RefreshCw size={15}/> Refresh</button>
                {identity.role === "Admin" && <button className="btn btn-primary" onClick={() => openSubjectForm()}><Plus size={15}/> Add subject</button>}
              </div>
            </div>
            {subjectsError && <div className="mt-4 rounded-xl bg-rose-50 border border-rose-100 p-3 text-sm text-rose-700">{subjectsError}</div>}
            {subjectNotice && <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-sm text-emerald-700">{subjectNotice}</div>}
            {showSubjectForm && <form onSubmit={saveSubject} className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
              <h4 className="font-bold mb-3">{editingSubject ? "Edit subject" : "Add a subject"}</h4>
              <div className="grid sm:grid-cols-2 gap-3">
                <div><label className="label">Subject name *</label><input className="field" required autoFocus maxLength={100} placeholder="e.g. Mathematics" value={subjectName} onChange={e => setSubjectName(e.target.value)}/></div>
                <div><label className="label">Short code</label><input className="field" maxLength={20} placeholder="e.g. MTH" value={subjectCode} onChange={e => setSubjectCode(e.target.value)}/></div>
              </div>
              <p className="text-xs text-slate-500 mt-2">Short codes are optional. Subject names and codes must be unique within this school.</p>
              <div className="flex gap-2 mt-4"><button className="btn btn-primary" type="submit" disabled={savingSubject}>{savingSubject ? "Saving..." : editingSubject ? "Save changes" : "Add subject"}</button><button className="btn btn-light" type="button" onClick={() => setShowSubjectForm(false)}>Cancel</button></div>
            </form>}
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="card p-4"><p className="text-xs text-slate-500">Total subjects</p><p className="text-2xl font-black mt-1">{subjects.length}</p></div>
            <div className="card p-4"><p className="text-xs text-slate-500">Active subjects</p><p className="text-2xl font-black text-emerald-600 mt-1">{subjects.filter(x => x.is_active).length}</p></div>
            <div className="card p-4"><p className="text-xs text-slate-500">Inactive subjects</p><p className="text-2xl font-black text-slate-500 mt-1">{subjects.filter(x => !x.is_active).length}</p></div>
          </div>
          <div className="card p-5 md:p-6">
            <div className="relative max-w-md"><Search size={16} className="absolute left-3 top-3 text-slate-400"/><input className="field pl-9" placeholder="Search subjects or short codes" value={subjectSearch} onChange={e => setSubjectSearch(e.target.value)}/></div>
            {subjectsLoading ? <div className="py-10 text-center text-sm text-slate-500">Loading subjects...</div> : subjects.length === 0 ? <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl mt-4"><BookOpen size={32} className="mx-auto text-slate-300"/><h4 className="font-bold mt-3">No subjects added yet</h4><p className="text-sm text-slate-500 mt-1">Add the subjects taught at this school to prepare for teacher assignments and results.</p>{identity.role === "Admin" && <button className="btn btn-primary mt-4" onClick={() => openSubjectForm()}><Plus size={15}/> Add the first subject</button>}</div> : (() => { const filtered = subjects.filter(x => `${x.name} ${x.short_code || ""}`.toLowerCase().includes(subjectSearch.trim().toLowerCase())); return filtered.length === 0 ? <p className="text-sm text-slate-500 text-center py-8">No subjects match your search.</p> : <div className="overflow-x-auto mt-4"><table className="table w-full"><thead><tr><th>Subject</th><th>Short code</th><th>Status</th></tr></thead><tbody>{filtered.map(subject => <tr key={subject.id}><td className="font-semibold">{subject.name}</td><td className="text-slate-500">{subject.short_code || "—"}</td><td><span className={`pill ${subject.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{subject.is_active ? "Active" : "Inactive"}</span></td>{identity.role === "Admin" && <td><div className="flex items-center gap-1"><button className="p-2 rounded-lg text-slate-500 hover:bg-slate-100" onClick={() => openSubjectForm(subject)} aria-label={`Edit ${subject.name}`}><Pencil size={15}/></button><button className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-50" disabled={changingSubject === subject.id} onClick={() => void toggleSubjectStatus(subject)} aria-label={subject.is_active ? `Deactivate ${subject.name}` : `Reactivate ${subject.name}`}>{subject.is_active ? <UserX size={15}/> : <UserCheck size={15}/>}</button></div></td>}</tr>)}</tbody></table><p className="text-xs text-slate-400 mt-3">Showing {filtered.length} of {subjects.length} subjects.</p></div>; })()}
          </div>
        </section>}

        {active === "Staff Management" && <section className="space-y-5">
          <div className="card p-5 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="text-lg font-bold">Teacher accounts</h3><p className="text-sm text-slate-500 mt-1">Create teacher login accounts for {identity.schoolName}. Klasrum generates a unique temporary password for each teacher.</p></div>
              <div className="flex gap-2"><button className="btn btn-light" onClick={() => void loadStaff(identity.schoolId)} disabled={staffLoading}><RefreshCw size={15}/> Refresh</button>{identity.role === "Admin" && <button className="btn btn-primary" onClick={() => { setShowStaffForm(v => !v); setStaffError(""); }}><UserPlus size={15}/> Add teacher</button>}</div>
            </div>
            {staffError && <div className="mt-4 rounded-xl bg-rose-50 border border-rose-100 p-3 text-sm text-rose-700">{staffError}</div>}
            {staffNotice && <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-sm text-emerald-700 flex items-start gap-2"><CheckCircle2 size={16} className="mt-0.5 shrink-0"/>{staffNotice}</div>}
            {showStaffForm && <form onSubmit={createTeacherAccount} className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/50 p-4 space-y-3">
              <h4 className="font-bold">Create teacher login</h4>
              <div className="grid sm:grid-cols-2 gap-3"><div><label className="label">Teacher's full name *</label><input className="field" required maxLength={120} autoComplete="name" placeholder="e.g. John Okafor" value={staffName} onChange={e => setStaffName(e.target.value)}/></div><div><label className="label">Email address *</label><input className="field" type="email" required maxLength={254} autoComplete="email" placeholder="teacher@example.com" value={staffEmail} onChange={e => setStaffEmail(e.target.value)}/></div></div>
              <p className="text-xs text-slate-600">A unique temporary password will be generated. It will appear once after account creation, so copy or save it securely. The teacher must change it before entering Klasrum.</p>
              <div className="flex gap-2"><button className="btn btn-primary" type="submit" disabled={savingStaff}>{savingStaff ? "Creating account..." : "Create teacher account"}</button><button className="btn btn-light" type="button" onClick={() => setShowStaffForm(false)}>Cancel</button></div>
            </form>}
            {issuedCredentials && <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-bold"><CheckCircle2 size={18}/> Teacher account created</div>
              <div className="grid sm:grid-cols-2 gap-3 text-sm"><div><p className="text-xs text-slate-500">Teacher</p><p className="font-semibold">{issuedCredentials.fullName}</p></div><div><p className="text-xs text-slate-500">Login email</p><p className="font-semibold break-all">{issuedCredentials.email}</p></div></div>
              <div><label className="label">Temporary password</label><div className="flex gap-2"><input className="field font-mono" readOnly type={showIssuedPassword ? "text" : "password"} value={issuedCredentials.password}/><button className="btn btn-light shrink-0" type="button" onClick={() => setShowIssuedPassword(v => !v)} aria-label={showIssuedPassword ? "Hide temporary password" : "Show temporary password"}>{showIssuedPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button><button className="btn btn-light shrink-0" type="button" onClick={() => void copyText(issuedCredentials.password, "Temporary password")} aria-label="Copy temporary password"><Copy size={17}/></button></div></div>
              <button className="btn btn-primary" type="button" onClick={() => void copyText(`Klasrum teacher login\nName: ${issuedCredentials.fullName}\nEmail: ${issuedCredentials.email}\nTemporary password: ${issuedCredentials.password}\n\nYou must change this password the first time you sign in.`, "Login details")}><Copy size={15}/> Copy all login details</button>
              {copyNotice && <p className="text-xs text-emerald-800">{copyNotice}</p>}
              <p className="text-xs text-emerald-900">For security, this temporary password is displayed only once. If it is lost, create a password-reset flow rather than trying to retrieve it.</p>
              <button type="button" className="text-xs underline text-emerald-800" onClick={() => setIssuedCredentials(null)}>Close credentials</button>
            </div>}
          </div>
          <div className="grid sm:grid-cols-3 gap-3"><div className="card p-4"><p className="text-xs text-slate-500">Total teacher accounts</p><p className="text-2xl font-black mt-1">{staff.length}</p></div><div className="card p-4"><p className="text-xs text-slate-500">Active teachers</p><p className="text-2xl font-black text-emerald-600 mt-1">{staff.filter(t => t.is_active).length}</p></div><div className="card p-4"><p className="text-xs text-slate-500">Inactive teachers</p><p className="text-2xl font-black text-slate-500 mt-1">{staff.filter(t => !t.is_active).length}</p></div></div>
          <div className="card p-5 md:p-6"><div className="relative max-w-md"><Search size={16} className="absolute left-3 top-3 text-slate-400"/><input className="field pl-9" placeholder="Search teachers by name or email" value={staffSearch} onChange={e => setStaffSearch(e.target.value)}/></div>
            {staffLoading ? <div className="py-10 text-center text-sm text-slate-500">Loading teacher accounts...</div> : staff.length === 0 ? <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl mt-4"><Users size={32} className="mx-auto text-slate-300"/><h4 className="font-bold mt-3">No teacher accounts yet</h4><p className="text-sm text-slate-500 mt-1">Create teacher accounts here. You can assign their classes and subjects after account creation.</p>{identity.role === "Admin" && <button className="btn btn-primary mt-4" onClick={() => setShowStaffForm(true)}><UserPlus size={15}/> Create first teacher account</button>}</div> : (() => { const filtered = staff.filter(t => `${t.full_name} ${t.email || ""}`.toLowerCase().includes(staffSearch.trim().toLowerCase())); return filtered.length === 0 ? <p className="text-sm text-slate-500 text-center py-8">No teachers match your search.</p> : <div className="overflow-x-auto mt-4"><table className="table w-full"><thead><tr><th>Teacher</th><th>Email / login</th><th>Status</th></tr></thead><tbody>{filtered.map(teacher => <tr key={teacher.id}><td className="font-semibold">{teacher.full_name}</td><td className="text-slate-500 break-all">{teacher.email || "—"}</td><td><span className={`pill ${teacher.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{teacher.is_active ? "Active" : "Inactive"}</span></td></tr>)}</tbody></table><p className="text-xs text-slate-400 mt-3">Showing {filtered.length} of {staff.length} teacher accounts.</p></div>; })()}
          </div>
          <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 text-sm text-blue-900"><strong>Account security:</strong> Temporary passwords are unique, generated on the trusted server, and never stored in the school database. Teachers are forced to choose a new password on first login. Share credentials privately.</div>
        </section>}

        {active === "Grading Configuration" && <section className="space-y-5">
          <div className="card p-5 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="text-lg font-bold">Grading scales</h3><p className="text-sm text-slate-500 mt-1">Set assessment maximums and the grade/remark ranges used by Klasrum when calculating results.</p></div>
              <div className="flex gap-2"><button className="btn btn-light" onClick={() => identity && void loadGradingSettings(identity.schoolId)} disabled={gradingLoading || savingGrading}><RefreshCw size={15}/> Refresh</button>{identity.role === "Admin" && <button className="btn btn-primary" onClick={() => { setShowGradingForm((v) => !v); setGradingError(""); }}><Plus size={15}/> New grading scale</button>}</div>
            </div>
            {gradingError && <div className="mt-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-sm">{gradingError}</div>}
            {gradingNotice && <div className="mt-4 p-3 rounded-xl bg-emerald-50 text-emerald-700 text-sm flex items-center gap-2"><CheckCircle2 size={16}/>{gradingNotice}</div>}
            {showGradingForm && <form onSubmit={createGradingScale} className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/40 p-4 space-y-4">
              <div><h4 className="font-bold">Create grading scale</h4><p className="text-xs text-slate-500 mt-1">The ranges must cover every possible score from zero to the combined CA and examination maximum, without gaps or overlaps.</p></div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div><label className="label">Scale name *</label><input className="field" required value={gradingName} onChange={(e) => setGradingName(e.target.value)} placeholder="e.g. Standard 100-point scale"/></div>
                <div><label className="label">CA maximum *</label><input className="field" type="number" min="0.01" step="0.01" required value={caMaximum} onChange={(e) => setCaMaximum(e.target.value)}/></div>
                <div><label className="label">Examination maximum *</label><input className="field" type="number" min="0.01" step="0.01" required value={examMaximum} onChange={(e) => setExamMaximum(e.target.value)}/></div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2"><div><h5 className="font-semibold text-sm">Grade bands</h5><p className="text-xs text-slate-500">Use adjacent ranges, e.g. 0–45, 45–50, 50–60.</p></div><button type="button" className="btn btn-light !text-xs" onClick={addGradeBand}><Plus size={14}/> Add band</button></div>
              <div className="space-y-2">{gradeBandDrafts.map((band, index) => <div key={index} className="grid grid-cols-2 sm:grid-cols-[1fr_1.5fr_1fr_1fr_auto] gap-2 items-end rounded-xl bg-white border border-slate-200 p-3">
                <div><label className="label">Grade</label><input className="field" required value={band.grade} onChange={(e) => updateGradeBand(index, "grade", e.target.value)} placeholder="A"/></div>
                <div><label className="label">Remark</label><input className="field" required value={band.remark} onChange={(e) => updateGradeBand(index, "remark", e.target.value)} placeholder="Excellent"/></div>
                <div><label className="label">Minimum</label><input className="field" type="number" step="0.01" required value={band.min_score} onChange={(e) => updateGradeBand(index, "min_score", e.target.value)}/></div>
                <div><label className="label">Maximum</label><input className="field" type="number" step="0.01" required value={band.max_score} onChange={(e) => updateGradeBand(index, "max_score", e.target.value)}/></div>
                <button type="button" className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg" onClick={() => removeGradeBand(index)} aria-label={`Remove grade band ${band.grade || index + 1}`}><X size={16}/></button>
              </div>)}</div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={makeGradingDefault} onChange={(e) => setMakeGradingDefault(e.target.checked)}/> Make this the school's default grading scale</label>
              <div className="flex flex-wrap gap-2"><button className="btn btn-primary" type="submit" disabled={savingGrading}>{savingGrading ? "Saving scale..." : "Save grading scale"}</button><button className="btn btn-light" type="button" onClick={() => setShowGradingForm(false)}>Cancel</button></div>
            </form>}
          </div>
          {gradingLoading ? <div className="card p-8 text-center text-sm text-slate-500">Loading grading scales...</div> : gradingScales.length === 0 ? <div className="card p-8 text-center"><ChartNoAxesCombined size={30} className="mx-auto text-slate-300"/><h4 className="font-bold mt-3">No grading scale configured</h4><p className="text-sm text-slate-500 mt-1">Create the school's first grading scale before entering or calculating student results.</p>{identity.role === "Admin" && <button className="btn btn-primary mt-4" onClick={() => setShowGradingForm(true)}><Plus size={15}/> Create first grading scale</button>}</div> : <div className="grid xl:grid-cols-2 gap-4">{gradingScales.map((scale) => <div className="card p-5" key={scale.id}>
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h4 className="font-bold">{scale.name}</h4><p className="text-xs text-slate-500 mt-1">CA: {scale.ca_max} · Examination: {scale.exam_max} · Total: {Number(scale.ca_max) + Number(scale.exam_max)}</p></div>{scale.is_default && <span className="pill bg-emerald-50 text-emerald-700">Default scale</span>}</div>
            <div className="overflow-x-auto mt-4"><table className="w-full text-sm"><thead><tr className="text-xs text-slate-400 border-b"><th className="text-left py-2">Grade</th><th className="text-left py-2">Remark</th><th className="text-right py-2">Score range</th></tr></thead><tbody>{(gradingBands[scale.id] || []).map((band) => <tr className="border-b border-slate-100 last:border-0" key={band.grade}><td className="py-2 font-bold">{band.grade}</td><td className="py-2 text-slate-600">{band.remark}</td><td className="py-2 text-right tabular-nums">{band.min_score} – {band.max_score}</td></tr>)}</tbody></table></div>
            <p className="text-[11px] text-slate-400 mt-3">{(gradingBands[scale.id] || []).length} grade bands · {scale.is_default ? "Used as the default for new score entries" : "Available for historical/configured result workflows"}</p>
          </div>)}</div>}
          <div className="rounded-xl bg-amber-50 border border-amber-100 p-4 text-sm text-amber-900"><strong>Important:</strong> Once a grading scale has been used to record scores, the database protects it from modification so previously calculated results cannot silently change. Create a new scale when your school needs a different grading structure.</div>
        </section>}
        {active === "Departments" && identity.role === "Admin" && <Departments schoolId={identity.schoolId} isAdmin={true} />}
        {active === "Teacher Assignments" && identity.role === "Admin" && <TeacherAssignments schoolId={identity.schoolId} isAdmin={true} />}

        {active === "My Teaching" && identity.role === "Teacher" && (
          <TeacherWorkspace schoolId={identity.schoolId} teacherId={identity.userId} />
        )}

        {active === "Results & Publishing" && identity.role === "Admin" && <ReportCards adminId={identity.userId} schoolId={identity.schoolId} schoolName={identity.schoolName} logoUrl={identity.logoUrl} principalName={identity.fullName} />}

        {active === "School Settings" && <section className="space-y-5">
          <div className="card p-5 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="text-lg font-bold">Academic sessions</h3><p className="text-sm text-slate-500 mt-1">Create each school year once. Klasrum automatically creates its three standard terms.</p></div>
              <div className="flex gap-2"><button className="btn btn-light" onClick={() => identity && void loadAcademicSettings(identity.schoolId)} disabled={academicLoading || savingAcademic}><RefreshCw size={15}/> Refresh</button>{identity.role === "Admin" && <button className="btn btn-primary" onClick={() => { setShowSessionForm((v) => !v); setAcademicError(""); }}><Plus size={15}/> New session</button>}</div>
            </div>
            {academicError && <div className="mt-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-sm">{academicError}</div>}
            {showSessionForm && <form onSubmit={createAcademicSession} className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
              <h4 className="font-bold mb-3">Create academic session</h4>
              <div className="grid sm:grid-cols-3 gap-3">
                <div><label className="label">Session name *</label><input className="field" required placeholder="e.g. 2026/2027" value={sessionName} onChange={(e) => setSessionName(e.target.value)}/></div>
                <div><label className="label">Session start date</label><input className="field" type="date" value={sessionStarts} onChange={(e) => setSessionStarts(e.target.value)}/></div>
                <div><label className="label">Session end date</label><input className="field" type="date" value={sessionEnds} onChange={(e) => setSessionEnds(e.target.value)}/></div>
              </div>
              <label className="flex items-center gap-2 text-sm mt-4"><input type="checkbox" checked={makeCurrent} onChange={(e) => setMakeCurrent(e.target.checked)}/> Make this the current academic session</label>
              <p className="text-xs text-slate-500 mt-2">First Term, Second Term and Third Term will be created automatically. You can enter their dates below.</p>
              <div className="flex gap-2 mt-4"><button className="btn btn-primary" type="submit" disabled={savingAcademic}>{savingAcademic ? "Creating..." : "Create session"}</button><button className="btn btn-light" type="button" onClick={() => setShowSessionForm(false)}>Cancel</button></div>
            </form>}
          </div>
          {academicLoading ? <div className="card p-8 text-center text-sm text-slate-500">Loading academic settings...</div> : academicSessions.length === 0 ? <div className="card p-8 text-center"><School size={30} className="mx-auto text-slate-300"/><h4 className="font-bold mt-3">No academic session created</h4><p className="text-sm text-slate-500 mt-1">Create the current school year to set up its terms and begin managing results.</p>{identity.role === "Admin" && <button className="btn btn-primary mt-4" onClick={() => setShowSessionForm(true)}><Plus size={15}/> Create first session</button>}</div> : academicSessions.map((session) => {
            const terms = ["First Term", "Second Term", "Third Term"].map((name) => academicTerms.find((term) => term.session_id === session.id && term.term_name === name)).filter(Boolean) as AcademicTerm[];
            return <div className="card p-5 md:p-6" key={session.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex-1 min-w-[220px]"><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-bold">{session.name}</h3>{session.is_current && <span className="pill bg-emerald-50 text-emerald-700">Current session</span>}</div><div className="grid sm:grid-cols-3 gap-2 mt-3"><div><label className="label">Session name</label><input className="field" value={sessionDrafts[session.id]?.name ?? session.name} disabled={identity.role !== "Admin"} onChange={(e) => setSessionDrafts((prev) => ({ ...prev, [session.id]: { name: e.target.value, starts: prev[session.id]?.starts ?? session.starts_on ?? "", ends: prev[session.id]?.ends ?? session.ends_on ?? "" } }))}/></div><div><label className="label">Starts</label><input className="field" type="date" value={sessionDrafts[session.id]?.starts ?? session.starts_on ?? ""} disabled={identity.role !== "Admin"} onChange={(e) => setSessionDrafts((prev) => ({ ...prev, [session.id]: { name: prev[session.id]?.name ?? session.name, starts: e.target.value, ends: prev[session.id]?.ends ?? session.ends_on ?? "" } }))}/></div><div><label className="label">Ends</label><input className="field" type="date" value={sessionDrafts[session.id]?.ends ?? session.ends_on ?? ""} disabled={identity.role !== "Admin"} onChange={(e) => setSessionDrafts((prev) => ({ ...prev, [session.id]: { name: prev[session.id]?.name ?? session.name, starts: prev[session.id]?.starts ?? session.starts_on ?? "", ends: e.target.value } }))}/></div></div>{identity.role === "Admin" && <button className="btn btn-light !text-xs mt-2" disabled={savingAcademic} onClick={() => void saveSessionDetails(session)}>Save session details</button>}</div>
                {identity.role === "Admin" && !session.is_current && <button className="btn btn-light" disabled={savingAcademic} onClick={() => void setCurrentSession(session.id)}>Set as current</button>}
              </div>
              <div className="grid lg:grid-cols-3 gap-3 mt-5">
                {terms.map((term) => <div key={term.id} className={`rounded-xl border p-4 ${term.status === "open" ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200"}`}>
                  <div className="flex items-center justify-between gap-2"><h4 className="font-bold text-sm">{term.term_name}</h4><span className={`pill ${term.status === "open" ? "bg-emerald-100 text-emerald-700" : term.status === "published" ? "bg-blue-50 text-blue-700" : term.status === "closed" ? "bg-slate-200 text-slate-700" : "bg-amber-50 text-amber-700"}`}>{term.status}</span></div>
                  <div className="grid grid-cols-2 gap-2 mt-4"><div><label className="label">Starts</label><input className="field" type="date" value={termDateDrafts[term.id]?.starts ?? term.starts_on ?? ""} disabled={identity.role !== "Admin"} onChange={(e) => setTermDateDrafts((prev) => ({ ...prev, [term.id]: { starts: e.target.value, ends: prev[term.id]?.ends ?? term.ends_on ?? "" } }))}/></div><div><label className="label">Ends</label><input className="field" type="date" value={termDateDrafts[term.id]?.ends ?? term.ends_on ?? ""} disabled={identity.role !== "Admin"} onChange={(e) => setTermDateDrafts((prev) => ({ ...prev, [term.id]: { starts: prev[term.id]?.starts ?? term.starts_on ?? "", ends: e.target.value } }))}/></div></div>
                  {identity.role === "Admin" && <div className="flex flex-wrap gap-2 mt-3"><button className="btn btn-light !text-xs" disabled={savingAcademic} onClick={() => void saveTermDates(term)}>Save dates</button>{session.is_current && term.status !== "open" && <button className="btn btn-primary !text-xs" disabled={savingAcademic} onClick={() => void activateTerm(term)}>Set active term</button>}{term.status === "open" && <span className="text-xs text-emerald-700 flex items-center gap-1"><CheckCircle2 size={14}/> Active term</span>}</div>}
                </div>)}
              </div>
              {terms.length !== 3 && <p className="text-xs text-rose-600 mt-3">One or more standard term records are missing. Please contact support before using this session.</p>}
            </div>;
          })}
          <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 text-sm text-blue-900"><strong>How this works:</strong> Only one session is marked current. Only a term belonging to the current session can be activated. Previous sessions and their term records remain available for historical records.</div>
        </section>}

        {active !== "Overview" && active !== "Classes & Students" && active !== "My Teaching" && active !== "Subjects" && active !== "Staff Management" && active !== "Grading Configuration" && active !== "Teacher Assignments" && active !== "Departments" && active !== "School Settings" && active !== "Results & Publishing" && active !== "Broadsheet" && <div className="card p-6 max-w-3xl">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 grid place-items-center"><AlertCircle size={20} /></div>
          <h3 className="font-bold text-lg mt-4">{active}</h3>
          <p className="text-sm text-slate-500 mt-2">This module is not connected to live database records yet. The Classes & Students module is now connected to Supabase.</p>
          <button className="btn btn-primary mt-5" onClick={() => setActive("Classes & Students")}><Users size={16} /> Go to Classes & Students</button>
        </div>}

        <footer className="text-center text-[10px] text-slate-400 py-8">© 2026 Klasrum · School, in sync · Progressive Web App</footer>
      </div>
    </main>
  </div>;
}
