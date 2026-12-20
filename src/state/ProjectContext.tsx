import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ProjectSolution, ProjectState } from '../types/project';
import { createEmptyProject, createSampleProject } from '../data/sampleProject';
import { solveProject } from '../engine/projectSolver';

const STORAGE_KEY = 'eit_calc_project_v1';

export type NavTabId =
  | 'overview'
  | 'mcp'
  | 'mdb'
  | 'transformer'
  | 'lighting'
  | 'cables'
  | 'report'
  | 'quick_cable'
  | 'quick_conduit'
  | 'quick_pump'
  | 'quick_tx'
  | 'quick_lighting';

interface ProjectContextValue {
  project: ProjectState;
  solution: ProjectSolution;
  activeTab: NavTabId;
  setActiveTab: (tab: NavTabId) => void;
  selectedMcpId: string;
  setSelectedMcpId: (id: string) => void;
  updateProject: (updater: (prev: ProjectState) => ProjectState) => void;
  loadSample: () => void;
  createNew: () => void;
  exportProjectJson: () => void;
  importProjectJson: (jsonText: string) => { ok: boolean; error?: string };
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

function loadInitialProject(): ProjectState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectState;
      if (parsed && parsed.schemaVersion === 1 && parsed.mdb && Array.isArray(parsed.mcps)) {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupt or restricted localStorage (e.g. strict file:// browser settings)
  }
  return createSampleProject();
}

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [project, setProject] = useState<ProjectState>(loadInitialProject);
  const [activeTab, setActiveTab] = useState<NavTabId>('overview');
  const [selectedMcpId, setSelectedMcpId] = useState<string>(
    () => project.mcps[0]?.id ?? 'mcp-1'
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignore storage quota / private mode
    }
  }, [project]);

  const solution = useMemo(() => solveProject(project), [project]);

  const updateProject = (updater: (prev: ProjectState) => ProjectState) => {
    setProject((prev) => updater(prev));
  };

  const loadSample = () => {
    const sample = createSampleProject();
    setProject(sample);
    setSelectedMcpId(sample.mcps[0]?.id ?? '');
    setActiveTab('overview');
  };

  const createNew = () => {
    const blank = createEmptyProject();
    setProject(blank);
    setSelectedMcpId(blank.mcps[0]?.id ?? '');
    setActiveTab('overview');
  };

  const exportProjectJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const safeName = (project.meta.projectName || 'EIT-Project').replace(/[\\/:*?"<>|]/g, '_');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.eit.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const importProjectJson = (jsonText: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(jsonText) as ProjectState;
      if (!parsed || parsed.schemaVersion !== 1 || !parsed.mdb || !Array.isArray(parsed.mcps)) {
        return { ok: false, error: 'รูปแบบไฟล์โปรเจกต์ไม่ถูกต้อง (ต้องเป็นไฟล์ .eit.json เวอร์ชัน 1)' };
      }
      setProject(parsed);
      setSelectedMcpId(parsed.mcps[0]?.id ?? '');
      setActiveTab('overview');
      return { ok: true };
    } catch {
      return { ok: false, error: 'ไม่สามารถอ่านไฟล์ JSON ได้ กรุณาตรวจสอบไฟล์อีกครั้ง' };
    }
  };

  return (
    <ProjectContext.Provider
      value={{
        project,
        solution,
        activeTab,
        setActiveTab,
        selectedMcpId,
        setSelectedMcpId,
        updateProject,
        loadSample,
        createNew,
        exportProjectJson,
        importProjectJson,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject(): ProjectContextValue {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useProject must be used inside ProjectProvider');
  return ctx;
}
