import { create } from "zustand";
import type { JobSummary, QueueState } from "@queuescope/schemas";

type DashboardState = {
  view: "jobs" | "audit";
  selectedQueue?: string;
  selectedJob?: JobSummary;
  state: QueueState;
  search: string;
  page: number;
  pageSize: number;
  selectedJobIds: string[];
  setSelectedQueue: (queue?: string) => void;
  setSelectedJob: (job?: JobSummary) => void;
  setState: (state: QueueState) => void;
  setSearch: (search: string) => void;
  setPage: (page: number) => void;
  setView: (view: "jobs" | "audit") => void;
  toggleJobSelection: (id: string) => void;
  clearJobSelection: () => void;
};

export const useDashboardStore = create<DashboardState>((set) => ({
  view: "jobs",
  state: "failed",
  search: "",
  page: 0,
  pageSize: 50,
  selectedJobIds: [],
  setSelectedQueue: (selectedQueue) => set({ selectedQueue, selectedJob: undefined, page: 0, selectedJobIds: [] }),
  setSelectedJob: (selectedJob) => set({ selectedJob }),
  setState: (state) => set({ state, selectedJob: undefined, page: 0, selectedJobIds: [] }),
  setSearch: (search) => set({ search, page: 0, selectedJobIds: [] }),
  setPage: (page) => set({ page: Math.max(0, page), selectedJob: undefined, selectedJobIds: [] }),
  setView: (view) => set({ view }),
  toggleJobSelection: (id) =>
    set((state) => ({
      selectedJobIds: state.selectedJobIds.includes(id)
        ? state.selectedJobIds.filter((selectedId) => selectedId !== id)
        : [...state.selectedJobIds, id]
    })),
  clearJobSelection: () => set({ selectedJobIds: [] })
}));
