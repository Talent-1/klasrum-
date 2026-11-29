"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle, CheckCircle2, Pencil, Plus, RefreshCw, Search,
  UserCheck, UserX, X
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Props = { schoolId: string; isAdmin: boolean };
type Department = {
  id: string;
  school_id: string;
  name: string;
  description: string | null;
  is_active: boolean;
};
type SchoolClass = {
  id: string;
  name: string;
  arm: string | null;
  level_order: number | null;
};
type Draft = { name: string; description: string };

const blankDraft: Draft = { name: "", description: "" };

const classLabel = (item: SchoolClass) =>
  `${item.name}${item.arm ? ` ${item.arm}` : ""}`;

export default function Departments({ schoolId, isAdmin }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [startLevel, setStartLevel] = useState("");
  const [savedStartLevel, setSavedStartLevel] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changing, setChanging] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [draft, setDraft] = useState<Draft>(blankDraft);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [departmentResult, classResult, schoolResult] = await Promise.all([
        supabase.from("departments")
          .select("id,school_id,name,description,is_active")
          .eq("school_id", schoolId)
          .order("name", { ascending: true }),
        supabase.from("classes")
          .select("id,name,arm,level_order")
          .eq("school_id", schoolId)
          .order("level_order", { ascending: true, nullsFirst: false })
          .order("name", { ascending: true })
          .order("arm", { ascending: true }),
        supabase.from("schools")
          .select("departmentalisation_start_level")
          .eq("id", schoolId)
          .single(),
      ]);
      if (departmentResult.error) throw departmentResult.error;
      if (classResult.error) throw classResult.error;
      if (schoolResult.error) throw schoolResult.error;

      setDepartments((departmentResult.data || []) as Department[]);
      setClasses((classResult.data || []) as SchoolClass[]);
      const configured = schoolResult.data?.departmentalisation_start_level;
      setSavedStartLevel(configured == null ? null : Number(configured));
      setStartLevel(configured == null ? "" : String(configured));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load department settings.");
    } finally {
      setLoading(false);
    }
  }, [schoolId, supabase]);

  useEffect(() => { void load(); }, [load]);

  const levelOptions = useMemo(() => {
    const unique = new Map<number, string>();
    for (const item of classes) {
      if (item.level_order == null || item.level_order <= 3) continue;
      if (!unique.has(item.level_order)) unique.set(item.level_order, classLabel(item));
    }
    return [...unique.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([value, sample]) => ({
        value,
        label: `From ${sample.replace(/\s+[A-Z]$/i, "")} (${value})`,
      }));
  }, [classes]);

  const openNew = () => {
    setEditing(null);
    setDraft(blankDraft);
    setError("");
    setNotice("");
    setShowForm(true);
  };

  const openEdit = (item: Department) => {
    setEditing(item);
    setDraft({ name: item.name, description: item.description || "" });
    setError("");
    setNotice("");
    setShowForm(true);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAdmin) return;
    const name = draft.name.trim().replace(/\s+/g, " ");
    const description = draft.description.trim() || null;
    if (!name) {
      setError("Enter a department name.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = editing
        ? await supabase.from("departments")
            .update({ name, description })
            .eq("id", editing.id)
            .eq("school_id", schoolId)
        : await supabase.from("departments")
            .insert({ school_id: schoolId, name, description, is_active: true });

      if (result.error) {
        if (result.error.code === "23505") {
          throw new Error("A department with that name already exists in this school.");
        }
        throw result.error;
      }
      setShowForm(false);
      setEditing(null);
      setDraft(blankDraft);
      await load();
      setNotice(editing ? "Department updated." : "Department created.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save this department.");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (item: Department) => {
    if (!isAdmin) return;
    const action = item.is_active ? "deactivate" : "reactivate";
    if (!window.confirm(`${action === "deactivate" ? "Deactivate" : "Reactivate"} ${item.name}? Existing academic records will be preserved.`)) return;
    setChanging(item.id);
    setError("");
    setNotice("");
    try {
      const { error: updateError } = await supabase.from("departments")
        .update({ is_active: !item.is_active })
        .eq("id", item.id)
        .eq("school_id", schoolId);
      if (updateError) throw updateError;
      await load();
      setNotice(item.is_active ? "Department deactivated. Existing records were preserved." : "Department reactivated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update department status.");
    } finally {
      setChanging(null);
    }
  };

  const saveStartLevel = async () => {
    if (!isAdmin) return;
    if (!startLevel) {
      setError("Choose the senior-secondary level where departmentalisation should begin.");
      return;
    }
    const selected = Number(startLevel);
    if (!levelOptions.some(option => option.value === selected)) {
      setError("That level is not available in this school's class list. Add or correct the senior classes first.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { error: updateError } = await supabase.from("schools")
        .update({ departmentalisation_start_level: selected })
        .eq("id", schoolId);
      if (updateError) throw updateError;
      setSavedStartLevel(selected);
      setNotice("Departmentalisation starting level saved. This setting does not activate student registration.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save the departmentalisation level.");
    } finally {
      setSaving(false);
    }
  };

  const filtered = departments.filter(item =>
    `${item.name} ${item.description || ""}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  const activeCount = departments.filter(item => item.is_active).length;
  const selectedLevelLabel = levelOptions.find(x => x.value === savedStartLevel)?.label;

  return (
    <section className="space-y-5">
      <div className="card p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">Department management</h3>
            <p className="text-sm text-slate-500 mt-1">
              Create the academic departments used by this school. Departments are school-defined.
            </p>
          </div>
          <div className="flex gap-2">
            <button className="btn btn-light" onClick={() => void load()} disabled={loading || saving}>
              <RefreshCw size={15} /> Refresh
            </button>
            {isAdmin && (
              <button className="btn btn-primary" onClick={openNew}>
                <Plus size={15} /> Add department
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-rose-50 border border-rose-100 p-3 text-sm text-rose-700 flex gap-2">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />{error}
          </div>
        )}
        {notice && (
          <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-sm text-emerald-700 flex gap-2">
            <CheckCircle2 size={16} className="shrink-0 mt-0.5" />{notice}
          </div>
        )}

        {showForm && (
          <form onSubmit={save} className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/50 p-4 space-y-3">
            <div className="flex justify-between items-center">
              <h4 className="font-bold">{editing ? "Edit department" : "Create department"}</h4>
              <button type="button" onClick={() => setShowForm(false)} aria-label="Close form">
                <X size={18} />
              </button>
            </div>
            <div>
              <label className="label">Department name *</label>
              <input
                className="field"
                required
                maxLength={80}
                value={draft.name}
                onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
                placeholder="e.g. Science"
              />
            </div>
            <div>
              <label className="label">Description (optional)</label>
              <textarea
                className="field min-h-20"
                maxLength={500}
                value={draft.description}
                onChange={e => setDraft(d => ({ ...d, description: e.target.value }))}
                placeholder="Brief description of this department"
              />
            </div>
            <div className="flex gap-2">
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? "Saving..." : editing ? "Save changes" : "Create department"}
              </button>
              <button className="btn btn-light" type="button" onClick={() => setShowForm(false)} disabled={saving}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="text-xs text-slate-500">Active departments</p>
          <p className="text-2xl font-black mt-1">{activeCount}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-slate-500">Departmentalisation begins</p>
          <p className="text-base font-bold mt-2">{selectedLevelLabel || "Not configured"}</p>
        </div>
      </div>

      <div className="card p-5 md:p-6 space-y-3">
        <div>
          <h3 className="font-bold">Senior-secondary starting level</h3>
          <p className="text-sm text-slate-500 mt-1">
            Choose whether students begin departmentalisation in SS1, SS2 or SS3.
            The choice is based on the level order already assigned to your classes.
          </p>
        </div>
        {isAdmin ? (
          <div className="flex flex-col sm:flex-row gap-2">
            <select className="field" value={startLevel} onChange={e => setStartLevel(e.target.value)}>
              <option value="">Select starting level</option>
              {levelOptions.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <button
              className="btn btn-primary shrink-0"
              onClick={() => void saveStartLevel()}
              disabled={saving || loading || !levelOptions.length || (startLevel !== "" && Number(startLevel) === savedStartLevel)}
            >
              {saving ? "Saving..." : "Save level"}
            </button>
          </div>
        ) : (
          <p className="text-sm font-semibold">{selectedLevelLabel || "Not configured"}</p>
        )}
        {!levelOptions.length && !loading && (
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg p-3">
            No senior-secondary classes with level order above 3 were found. Add or correct the school's senior classes before choosing this setting.
          </p>
        )}
        <p className="text-xs text-slate-500">
          Saving this preference does not activate individual subject registration for any class.
          Class registration remains disabled until it is deliberately configured in a later step.
        </p>
      </div>

      <div className="card p-5 md:p-6">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-3 text-slate-400" />
          <input
            className="field pl-9"
            placeholder="Search departments"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading departments...</div>
        ) : departments.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl mt-4">
            <h4 className="font-bold">No departments created yet</h4>
            <p className="text-sm text-slate-500 mt-1">Add the departments used by this school when students enter the configured senior-secondary stage.</p>
            {isAdmin && (
              <button className="btn btn-primary mt-4" onClick={openNew}>
                <Plus size={15} /> Create the first department
              </button>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-8">No departments match your search.</p>
        ) : (
          <div className="overflow-x-auto mt-4">
            <table className="table w-full">
              <thead>
                <tr><th>Department</th><th>Description</th><th>Status</th>{isAdmin && <th>Actions</th>}</tr>
              </thead>
              <tbody>
                {filtered.map(item => (
                  <tr key={item.id}>
                    <td className="font-semibold">{item.name}</td>
                    <td className="text-slate-500">{item.description || "—"}</td>
                    <td>
                      <span className={`pill ${item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                        {item.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    {isAdmin && (
                      <td>
                        <div className="flex items-center gap-1">
                          <button
                            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit ${item.name}`}
                          ><Pencil size={15} /></button>
                          <button
                            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                            disabled={changing === item.id}
                            onClick={() => void toggleStatus(item)}
                            aria-label={item.is_active ? `Deactivate ${item.name}` : `Reactivate ${item.name}`}
                          >{item.is_active ? <UserX size={15} /> : <UserCheck size={15} />}</button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-slate-400 mt-3">Showing {filtered.length} of {departments.length} departments.</p>
          </div>
        )}
      </div>

      <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 text-sm text-blue-900">
        <strong>Data protection:</strong> Departments are scoped to this school. Deactivation preserves existing academic history; it does not delete departments or alter student records.
      </div>
    </section>
  );
}
