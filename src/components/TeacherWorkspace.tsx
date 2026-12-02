"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen, Users, RefreshCw, AlertCircle, GraduationCap, ClipboardList,
  Save, CheckCircle2, ChevronDown, FileText, LockKeyhole,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Props = { schoolId: string; teacherId: string };
type Assignment = { id: string; class_id: string; subject_id: string | null; is_form_teacher: boolean };
type ClassRow = { id: string; name: string; arm: string | null; level_order: number | null };
type SubjectRow = { id: string; name: string; short_code: string | null };
type StudentRow = { id: string; class_id: string; admission_number: string; full_name: string; gender: string | null; is_active: boolean };
type AcademicTerm = { id: string; term_name: string; status: string; session_id: string };
type GradingScale = { id: string; name: string; ca_max: number; exam_max: number; is_default: boolean };
type ExistingScore = { id: string; student_id: string; ca_score: number; exam_score: number };
type TeachingClass = { classInfo: ClassRow; assignments: Assignment[]; subjects: SubjectRow[]; isFormTeacher: boolean; students: StudentRow[]; registrationReady: boolean; registeredStudentIdsBySubject: Record<string, string[]> };
type ScoreDraft = { ca: string; exam: string; reason: string };

const classLabel = (item: ClassRow) => `${item.name}${item.arm ? ` ${item.arm}` : ""}`;
const numericValue = (value: string) => value.trim() === "" ? null : Number(value);

export default function TeacherWorkspace({ schoolId, teacherId }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [classes, setClasses] = useState<TeachingClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");

  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [selectedTermId, setSelectedTermId] = useState("");
  const [gradingScale, setGradingScale] = useState<GradingScale | null>(null);
  const [academicLoading, setAcademicLoading] = useState(false);
  const [academicError, setAcademicError] = useState("");

  const [existingScores, setExistingScores] = useState<Record<string, ExistingScore>>({});
  const [drafts, setDrafts] = useState<Record<string, ScoreDraft>>({});
  const [scoresLoading, setScoresLoading] = useState(false);
  const [savingAll, setSavingAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data: assignmentRows, error: assignmentError } = await supabase
        .from("teacher_assignments")
        .select("id,class_id,subject_id,is_form_teacher")
        .eq("school_id", schoolId)
        .eq("teacher_id", teacherId);
      if (assignmentError) throw assignmentError;

      const assignments = (assignmentRows || []) as Assignment[];
      const classIds = [...new Set(assignments.map((item) => item.class_id))];
      if (!classIds.length) { setClasses([]); setSelectedClassId(""); return; }

      const subjectIds = [...new Set(assignments.map((item) => item.subject_id).filter((id): id is string => Boolean(id)))];
      const [classResult, subjectResult, studentResult, sessionResult, schoolResult] = await Promise.all([
        supabase.from("classes").select("id,name,arm,level_order").eq("school_id", schoolId).in("id", classIds),
        subjectIds.length
          ? supabase.from("subjects").select("id,name,short_code").eq("school_id", schoolId).in("id", subjectIds).eq("is_active", true)
          : Promise.resolve({ data: [], error: null }),
        supabase.from("students").select("id,class_id,admission_number,full_name,gender,is_active")
          .eq("school_id", schoolId).in("class_id", classIds).eq("is_active", true).order("full_name", { ascending: true }),
        supabase.from("academic_sessions").select("id").eq("school_id", schoolId).eq("is_current", true).maybeSingle(),
        supabase.from("schools").select("departmentalisation_start_level").eq("id", schoolId).single(),
      ]);
      if (classResult.error) throw classResult.error;
      if (subjectResult.error) throw subjectResult.error;
      if (studentResult.error) throw studentResult.error;
      if (sessionResult.error) throw sessionResult.error;
      if (schoolResult.error) throw schoolResult.error;

      const departmentalisationStartLevel = schoolResult.data?.departmentalisation_start_level == null ? null : Number(schoolResult.data.departmentalisation_start_level);
      const classRows = (classResult.data || []) as ClassRow[];
      const subjectRows = (subjectResult.data || []) as SubjectRow[];
      const studentRows = (studentResult.data || []) as StudentRow[];
      let registrationSettings: Array<{ class_id: string; registration_ready: boolean }> = [];
      let registrationRows: Array<{ student_id: string; subject_id: string }> = [];
      if (sessionResult.data?.id && classRows.length) {
        const studentIds = studentRows.map((student) => student.id);
        const [settingsResult, registrationsResult] = await Promise.all([
          supabase.from("class_session_registration_settings").select("class_id,registration_ready")
            .eq("school_id", schoolId).eq("session_id", sessionResult.data.id).in("class_id", classRows.map((item) => item.id)),
          studentIds.length
            ? supabase.from("student_subject_registrations").select("student_id,subject_id")
                .eq("school_id", schoolId).eq("session_id", sessionResult.data.id).eq("is_active", true).in("student_id", studentIds)
            : Promise.resolve({ data: [], error: null }),
        ]);
        if (settingsResult.error) throw settingsResult.error;
        if (registrationsResult.error) throw registrationsResult.error;
        registrationSettings = (settingsResult.data || []) as Array<{ class_id: string; registration_ready: boolean }>;
        registrationRows = (registrationsResult.data || []) as Array<{ student_id: string; subject_id: string }>;
      }
      const nextClasses = classRows.map((classInfo) => {
        const ownAssignments = assignments.filter((item) => item.class_id === classInfo.id);
        const ids = ownAssignments.map((item) => item.subject_id).filter((id): id is string => Boolean(id));
        const registrationReady = registrationSettings.some((setting) => setting.class_id === classInfo.id && setting.registration_ready)
          && departmentalisationStartLevel !== null
          && classInfo.level_order !== null
          && classInfo.level_order >= departmentalisationStartLevel;
        const classStudentIds = new Set(studentRows.filter((student) => student.class_id === classInfo.id).map((student) => student.id));
        const registeredStudentIdsBySubject: Record<string, string[]> = {};
        registrationRows.forEach((row) => {
          if (!classStudentIds.has(row.student_id)) return;
          registeredStudentIdsBySubject[row.subject_id] = [...(registeredStudentIdsBySubject[row.subject_id] || []), row.student_id];
        });
        return {
          classInfo,
          assignments: ownAssignments,
          subjects: subjectRows.filter((subject) => ids.includes(subject.id)),
          isFormTeacher: ownAssignments.some((item) => item.is_form_teacher),
          students: studentRows.filter((student) => student.class_id === classInfo.id),
          registrationReady,
          registeredStudentIdsBySubject,
        };
      }).sort((a, b) => (a.classInfo.level_order ?? 999) - (b.classInfo.level_order ?? 999) || a.classInfo.name.localeCompare(b.classInfo.name));

      setClasses(nextClasses);
      setSelectedClassId((current) => nextClasses.some((item) => item.classInfo.id === current) ? current : nextClasses[0]?.classInfo.id || "");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to load your teaching assignments.");
    } finally { setLoading(false); }
  }, [schoolId, teacherId, supabase]);

  useEffect(() => { void load(); }, [load]);

  const loadAcademicContext = useCallback(async () => {
    setAcademicLoading(true); setAcademicError(""); setNotice("");
    try {
      const [sessionResult, scaleResult] = await Promise.all([
        supabase.from("academic_sessions").select("id,name,is_current").eq("school_id", schoolId).eq("is_current", true).maybeSingle(),
        supabase.from("grading_scales").select("id,name,ca_max,exam_max,is_default").eq("school_id", schoolId).eq("is_default", true).maybeSingle(),
      ]);
      if (sessionResult.error) throw sessionResult.error;
      if (scaleResult.error) throw scaleResult.error;
      if (!sessionResult.data) throw new Error("Your school has not selected a current academic session yet.");
      if (!scaleResult.data) throw new Error("Your school has not configured a default grading scale. Please contact the administrator.");

      const { data: termRows, error: termError } = await supabase.from("academic_terms")
        .select("id,term_name,status,session_id")
        .eq("school_id", schoolId)
        .eq("session_id", sessionResult.data.id)
        .order("term_name", { ascending: true });
      if (termError) throw termError;
      const availableTerms = (termRows || []) as AcademicTerm[];
      setTerms(availableTerms);
      setGradingScale(scaleResult.data as GradingScale);
      const openTerm = availableTerms.find((term) => term.status === "open");
      setSelectedTermId((current) => availableTerms.some((term) => term.id === current && term.status === "open") ? current : openTerm?.id || "");
      if (!openTerm && !availableTerms.some((term) => term.status === "open")) {
        setAcademicError("There is no open term in the current academic session. Score entry becomes available when the administrator opens a term.");
      }
    } catch (err: unknown) {
      setAcademicError(err instanceof Error ? err.message : "Unable to load the current academic session and grading configuration.");
      setTerms([]); setSelectedTermId(""); setGradingScale(null);
    } finally { setAcademicLoading(false); }
  }, [schoolId, supabase]);

  useEffect(() => { void loadAcademicContext(); }, [loadAcademicContext]);

  const selectedClass = classes.find((item) => item.classInfo.id === selectedClassId) || null;
  const availableSubjects = selectedClass?.subjects || [];
  const selectedSubject = availableSubjects.find((subject) => subject.id === selectedSubjectId) || null;
  const studentsForSelectedSubject = useMemo(() => selectedClass
    ? selectedClass.registrationReady
      ? selectedClass.students.filter((student) => (selectedClass.registeredStudentIdsBySubject[selectedSubjectId] || []).includes(student.id))
      : selectedClass.students
    : [], [selectedClass, selectedSubjectId]);
  const selectedTerm = terms.find((term) => term.id === selectedTermId) || null;
  const scoreEntryOpen = selectedTerm?.status === "open" && Boolean(gradingScale);

  useEffect(() => {
    if (!availableSubjects.some((subject) => subject.id === selectedSubjectId)) {
      setSelectedSubjectId(availableSubjects[0]?.id || "");
    }
  }, [selectedClassId, availableSubjects, selectedSubjectId]);

  const loadScores = useCallback(async () => {
    if (!selectedClassId || !selectedSubjectId || !selectedTermId || !selectedClass) {
      setExistingScores({}); setDrafts({}); return;
    }
    setScoresLoading(true); setError(""); setNotice("");
    try {
      const { data, error: scoreError } = await supabase.from("scores")
        .select("id,student_id,ca_score,exam_score")
        .eq("school_id", schoolId)
        .eq("class_id", selectedClassId)
        .eq("subject_id", selectedSubjectId)
        .eq("term_id", selectedTermId);
      if (scoreError) throw scoreError;
      const map: Record<string, ExistingScore> = {};
      const nextDrafts: Record<string, ScoreDraft> = {};
      ((data || []) as ExistingScore[]).forEach((score) => {
        map[score.student_id] = score;
        nextDrafts[score.student_id] = { ca: String(score.ca_score), exam: String(score.exam_score), reason: "" };
      });
      studentsForSelectedSubject.forEach((student) => {
        if (!nextDrafts[student.id]) nextDrafts[student.id] = { ca: "", exam: "", reason: "" };
      });
      setExistingScores(map); setDrafts(nextDrafts);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to retrieve previously saved scores.");
      setExistingScores({}); setDrafts({});
    } finally { setScoresLoading(false); }
  }, [schoolId, selectedClassId, selectedSubjectId, selectedTermId, selectedClass, studentsForSelectedSubject, supabase]);

  useEffect(() => { void loadScores(); }, [loadScores]);

  const updateDraft = (studentId: string, field: keyof ScoreDraft, value: string) => {
    setDrafts((current) => ({ ...current, [studentId]: { ...(current[studentId] || { ca: "", exam: "", reason: "" }), [field]: value } }));
    setNotice("");
  };

  const saveAllScores = async () => {
    if (!selectedSubject || !selectedTerm || !gradingScale || !scoreEntryOpen || !selectedClass) return;

    setError("");
    setNotice("");

    const pending: Array<{ student: StudentRow; ca: number; exam: number; reason: string; changed: boolean }> = [];
    const validationErrors: string[] = [];

    for (const student of studentsForSelectedSubject) {
      const draft = drafts[student.id] || { ca: "", exam: "", reason: "" };
      const existing = existingScores[student.id];
      const ca = numericValue(draft.ca);
      const exam = numericValue(draft.exam);

      // Leave a completely untouched, never-saved row out of this batch.
      if (!existing && !draft.ca.trim() && !draft.exam.trim()) continue;
      if (ca === null || exam === null || !Number.isFinite(ca) || !Number.isFinite(exam)) {
        validationErrors.push(`${student.full_name}: enter both CA and examination scores.`);
        continue;
      }
      if (ca < 0 || ca > Number(gradingScale.ca_max)) {
        validationErrors.push(`${student.full_name}: CA must be between 0 and ${gradingScale.ca_max}.`);
        continue;
      }
      if (exam < 0 || exam > Number(gradingScale.exam_max)) {
        validationErrors.push(`${student.full_name}: examination must be between 0 and ${gradingScale.exam_max}.`);
        continue;
      }

      const changed = Boolean(existing && (Number(existing.ca_score) !== ca || Number(existing.exam_score) !== exam));
      if (existing && changed && !draft.reason.trim()) {
        validationErrors.push(`${student.full_name}: provide a correction reason.`);
        continue;
      }
      if (!existing || changed) pending.push({ student, ca, exam, reason: draft.reason.trim(), changed });
    }

    if (validationErrors.length) {
      setError(`Please correct the following before saving:\n${validationErrors.join("\n")}`);
      return;
    }
    if (!pending.length) {
      setNotice("There are no new or changed scores to save.");
      return;
    }

    setSavingAll(true);
    let successCount = 0;
    const failures: string[] = [];
    try {
      // Save each student through the existing audited RPC. One failed row does not
      // prevent the remaining students from being attempted.
      for (const item of pending) {
        const { error: rpcError } = await supabase.rpc("save_subject_score", {
          p_student_id: item.student.id,
          p_subject_id: selectedSubject.id,
          p_term_id: selectedTerm.id,
          p_ca_score: item.ca,
          p_exam_score: item.exam,
          p_reason: item.changed ? item.reason : null,
        });
        if (rpcError) failures.push(`${item.student.full_name}: ${rpcError.message}`);
        else successCount += 1;
      }

      await loadScores();
      if (failures.length) {
        // Keep failed rows' typed values on screen so the teacher can retry them.
        const failedIds = new Set(pending.filter((item) => failures.some((message) => message.startsWith(`${item.student.full_name}:`))).map((item) => item.student.id));
        setDrafts((current) => {
          const restored = { ...current };
          failedIds.forEach((id) => { restored[id] = drafts[id] || restored[id]; });
          return restored;
        });
        setError(`${successCount} of ${pending.length} student record(s) saved. The following could not be saved:\n${failures.join("\n")}`);
      } else {
        setNotice(`Successfully saved scores for all ${successCount} student(s). Klasrum calculates the totals automatically.`);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred while saving the class scores.");
    } finally {
      setSavingAll(false);
    }
  };

  const filtered = classes.filter((item) => {
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return `${classLabel(item.classInfo)} ${item.subjects.map((s) => s.name).join(" ")}`.toLowerCase().includes(term);
  });
  const totalStudents = classes.reduce((sum, item) => sum + item.students.length, 0);
  const subjectCount = new Set(classes.flatMap((item) => item.subjects.map((s) => s.id))).size;
  const formTeacherCount = classes.filter((item) => item.isFormTeacher).length;
  const savedCount = Object.keys(existingScores).length;
  const formatMax = (value: number) => Number.isInteger(Number(value)) ? String(value) : Number(value).toFixed(2);

  return <section className="space-y-5">
    <div className="grid grid-cols-2 xl:grid-cols-3 gap-3">
      <div className="card p-4"><div className="flex items-center justify-between"><p className="text-xs text-slate-500">My classes</p><BookOpen className="text-[#3157d5]" size={19}/></div><p className="text-2xl font-black mt-2">{classes.length}</p></div>
      <div className="card p-4"><div className="flex items-center justify-between"><p className="text-xs text-slate-500">My subjects</p><GraduationCap className="text-[#3157d5]" size={19}/></div><p className="text-2xl font-black mt-2">{subjectCount}</p></div>
      <div className="card p-4 col-span-2 xl:col-span-1"><div className="flex items-center justify-between"><p className="text-xs text-slate-500">Assigned students</p><Users className="text-[#3157d5]" size={19}/></div><p className="text-2xl font-black mt-2">{totalStudents}</p><p className="text-xs text-slate-400 mt-1">{formTeacherCount} form-teacher assignment(s)</p></div>
    </div>

    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div><h3 className="font-bold text-lg">My teaching assignments</h3><p className="text-xs text-slate-400 mt-1">Your assigned classes and subjects, with score entry for each subject assignment.</p></div>
        <button className="btn btn-light" onClick={() => { void load(); void loadAcademicContext(); }} disabled={loading || academicLoading}><RefreshCw size={15} className={loading || academicLoading ? "animate-spin" : ""}/> Refresh</button>
      </div>
      <input className="field mb-4" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search my classes or subjects..." />
      {error && <div className="p-3 mb-3 rounded-xl bg-rose-50 text-rose-700 text-sm flex gap-2 items-start"><AlertCircle size={17} className="shrink-0 mt-0.5"/><span>{error}</span></div>}
      {notice && <div className="p-3 mb-3 rounded-xl bg-emerald-50 text-emerald-700 text-sm flex gap-2 items-start"><CheckCircle2 size={17} className="shrink-0 mt-0.5"/><span>{notice}</span></div>}
      {loading ? <div className="py-10 text-center text-sm text-slate-400">Loading your assignments...</div> : filtered.length === 0 ?
        <div className="py-10 text-center border border-dashed border-slate-200 rounded-2xl"><ClipboardList className="mx-auto text-slate-300" size={30}/><h4 className="font-bold mt-3">{classes.length ? "No matching assignments" : "No teaching assignments yet"}</h4><p className="text-sm text-slate-500 mt-1">{classes.length ? "Try another search." : "Ask your school administrator to assign your classes and subjects in Klasrum."}</p></div> :
        <div className="grid xl:grid-cols-2 gap-4">{filtered.map((item) => <article key={item.classInfo.id} className="rounded-2xl border border-slate-200 p-4">
          <div className="flex items-start justify-between gap-3"><div><h4 className="font-bold text-base">{classLabel(item.classInfo)}</h4><p className="text-xs text-slate-400 mt-1">{item.students.filter(student => !item.registrationReady || item.subjects.some(subject => (item.registeredStudentIdsBySubject[subject.id] || []).includes(student.id))).length} eligible student(s)</p></div>{item.isFormTeacher && <span className="pill bg-violet-50 text-violet-700">Form teacher</span>}</div>
          <div className="mt-4"><p className="text-xs font-semibold text-slate-500 mb-2">Assigned subjects</p>{item.subjects.length ? <div className="flex flex-wrap gap-2">{item.subjects.map((subject) => <button key={subject.id} type="button" onClick={() => { setSelectedClassId(item.classInfo.id); setSelectedSubjectId(subject.id); document.getElementById("teacher-score-entry")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className={`pill border ${selectedClassId === item.classInfo.id && selectedSubjectId === subject.id ? "bg-blue-100 text-blue-800 border-blue-200" : "bg-blue-50 text-blue-700 border-transparent"}`}>{subject.name}{subject.short_code ? ` · ${subject.short_code}` : ""}</button>)}</div> : <p className="text-sm text-slate-400">No subject assignments for this class.</p>}</div>
          <div className="mt-4 border-t border-slate-100 pt-3"><p className="text-xs font-semibold text-slate-500 mb-2">Students eligible for my assigned subjects</p>{item.students.filter(student => !item.registrationReady || item.subjects.some(subject => (item.registeredStudentIdsBySubject[subject.id] || []).includes(student.id))).length ? <div className="max-h-40 overflow-y-auto divide-y divide-slate-100">{item.students.filter(student => !item.registrationReady || item.subjects.some(subject => (item.registeredStudentIdsBySubject[subject.id] || []).includes(student.id))).map((student) => <div key={student.id} className="py-2 flex items-center justify-between gap-3"><div className="min-w-0"><p className="text-sm font-medium truncate">{student.full_name}</p><p className="text-xs text-slate-400">{student.admission_number}</p></div><span className="text-xs text-slate-400">{student.gender || "—"}</span></div>)}</div> : <p className="text-sm text-slate-400">No students are registered for your assigned subject(s) in this class.</p>}</div>
        </article>)}</div>}
    </div>

    <div id="teacher-score-entry" className="card p-5 scroll-mt-24">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><div className="flex items-center gap-2"><FileText size={19} className="text-[#3157d5]"/><h3 className="font-bold text-lg">Subject score entry</h3></div><p className="text-xs text-slate-500 mt-1">Enter CA and examination marks only. Klasrum calculates the subject total automatically.</p></div>
        <button className="btn btn-light" onClick={() => void loadScores()} disabled={scoresLoading || !selectedSubjectId || !selectedTermId}><RefreshCw size={15} className={scoresLoading ? "animate-spin" : ""}/> Reload scores</button>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 mt-5">
        <div><label className="label">Assigned class</label><select className="field" value={selectedClassId} onChange={(e) => { setSelectedClassId(e.target.value); setSelectedSubjectId(""); }}><option value="">Select class</option>{classes.map((item) => <option key={item.classInfo.id} value={item.classInfo.id}>{classLabel(item.classInfo)}</option>)}</select></div>
        <div><label className="label">Assigned subject</label><select className="field" value={selectedSubjectId} onChange={(e) => setSelectedSubjectId(e.target.value)} disabled={!availableSubjects.length}><option value="">Select subject</option>{availableSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></div>
        <div><label className="label">Current term</label><select className="field" value={selectedTermId} onChange={(e) => setSelectedTermId(e.target.value)} disabled={!terms.some((term) => term.status === "open")}><option value="">Select open term</option>{terms.filter((term) => term.status === "open").map((term) => <option key={term.id} value={term.id}>{term.term_name}</option>)}</select></div>
      </div>

      {academicLoading && <p className="text-sm text-slate-500 mt-4">Loading current session and grading configuration...</p>}
      {academicError && <div className="mt-4 p-3 rounded-xl bg-amber-50 text-amber-800 text-sm flex gap-2"><AlertCircle size={17} className="shrink-0"/>{academicError}</div>}
      {gradingScale && <div className="mt-4 rounded-xl bg-blue-50 border border-blue-100 p-3 text-sm text-blue-900"><strong>{gradingScale.name}</strong> · CA maximum: {formatMax(gradingScale.ca_max)} · Examination maximum: {formatMax(gradingScale.exam_max)}. These limits come from your school's administrator-configured grading scale.</div>}
      {!selectedClass && <div className="py-10 text-center text-sm text-slate-500">Select one of your assigned classes to begin.</div>}
      {selectedClass && !availableSubjects.length && <div className="py-8 text-center text-sm text-slate-500">You have no subject assignment for this class. Form-teacher assignments alone do not permit subject score entry.</div>}
      {selectedClass && selectedSubject && !selectedTerm && !academicLoading && !academicError && <div className="py-8 text-center text-sm text-slate-500">Select an open term to enter scores.</div>}
      {selectedClass && selectedSubject && selectedTerm && gradingScale && <>
        <div className="flex flex-wrap items-center justify-between gap-2 mt-5 mb-3"><div><h4 className="font-semibold">{classLabel(selectedClass.classInfo)} · {selectedSubject.name}</h4><p className="text-xs text-slate-500">{selectedTerm.term_name} · {savedCount} of {studentsForSelectedSubject.length} student(s) have saved scores for this subject.{selectedClass.registrationReady ? " Individual registration is active for this class." : " Legacy class-wide score entry is active."}</p></div><span className={`pill ${scoreEntryOpen ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{scoreEntryOpen ? "Score entry open" : "Read only"}</span></div>
        {!scoreEntryOpen && <div className="mb-3 p-3 rounded-xl bg-slate-100 text-slate-600 text-sm flex gap-2"><LockKeyhole size={17}/>This term is not open. Scores cannot be submitted or corrected.</div>}
        {scoresLoading ? <div className="py-10 text-center text-sm text-slate-400">Loading saved scores...</div> : studentsForSelectedSubject.length === 0 ? <div className="py-8 text-center text-sm text-slate-500">{selectedClass.registrationReady ? "No students in this class are actively registered for this subject." : "There are no active students in this class."}</div> :
          <div className="overflow-x-auto -mx-1">
            <table className="table w-full min-w-[680px]">
              <thead><tr><th>Student name</th><th>Student ID / Admission no.</th><th>CA score ({formatMax(gradingScale.ca_max)} max)</th><th>Examination score ({formatMax(gradingScale.exam_max)} max)</th></tr></thead>
              <tbody>{studentsForSelectedSubject.map((student) => {
                const draft = drafts[student.id] || { ca: "", exam: "", reason: "" };
                const existing = existingScores[student.id];
                return <tr key={student.id}>
                  <td className="font-semibold">{student.full_name}</td>
                  <td className="text-slate-500">{student.admission_number}</td>
                  <td><input aria-label={`CA score for ${student.full_name}`} className="field !w-28 !py-2" type="number" inputMode="decimal" min="0" max={gradingScale.ca_max} step="0.01" value={draft.ca} disabled={!scoreEntryOpen || savingAll} onChange={(e) => updateDraft(student.id, "ca", e.target.value)} placeholder="CA" /></td>
                  <td><input aria-label={`Examination score for ${student.full_name}`} className="field !w-32 !py-2" type="number" inputMode="decimal" min="0" max={gradingScale.exam_max} step="0.01" value={draft.exam} disabled={!scoreEntryOpen || savingAll} onChange={(e) => updateDraft(student.id, "exam", e.target.value)} placeholder="Exam" /></td>
                </tr>;
              })}</tbody>
            </table>
          </div>}
        <div className="mt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">Enter scores for as many students as needed, then save the entire class together. Existing scores only need saving when changed.</p>
          <button type="button" className="btn btn-primary justify-center" onClick={() => void saveAllScores()} disabled={!scoreEntryOpen || scoresLoading || savingAll || !studentsForSelectedSubject.length}>
            {savingAll ? <><RefreshCw size={15} className="animate-spin"/> Saving class scores...</> : <><Save size={15}/> Save all class scores</>}
          </button>
        </div>
        {studentsForSelectedSubject.some((student) => {
          const existing = existingScores[student.id]; const draft = drafts[student.id];
          return existing && draft && (Number(existing.ca_score) !== numericValue(draft.ca) || Number(existing.exam_score) !== numericValue(draft.exam));
        }) && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4"><h5 className="font-semibold text-sm text-amber-900">Score correction reasons</h5><p className="text-xs text-amber-800 mt-1">A reason is required for every correction to an already saved score. Enter the reason against the affected student before saving.</p><div className="space-y-3 mt-3">{studentsForSelectedSubject.filter((student) => {
          const existing = existingScores[student.id]; const draft = drafts[student.id];
          return existing && draft && (Number(existing.ca_score) !== numericValue(draft.ca) || Number(existing.exam_score) !== numericValue(draft.exam));
        }).map((student) => <div key={student.id}><label className="label">{student.full_name} · {student.admission_number}</label><input className="field" value={drafts[student.id]?.reason || ""} onChange={(e) => updateDraft(student.id, "reason", e.target.value)} placeholder="Explain why these scores are being corrected" disabled={savingAll}/></div>)}</div></div>}
        <p className="text-xs text-slate-400 mt-4">Only CA and examination marks are entered here. No total field is provided; totals and grades are calculated by the existing Klasrum database result engine and remain available to the class broadsheet and report card.</p>
      </>}
    </div>
  </section>;
}
