import { useSyncExternalStore } from "react";

export type ConsultationPrefill = {
  question?: string;
  caseNumber?: string;
  source?: string;
};

let isOpen = false;
let prefill: ConsultationPrefill | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function isConsultationPrefill(value: unknown): value is ConsultationPrefill {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.question === "string" ||
    typeof candidate.caseNumber === "string" ||
    typeof candidate.source === "string"
  );
}

export function openConsultationModal(nextPrefill?: ConsultationPrefill) {
  prefill = isConsultationPrefill(nextPrefill) ? nextPrefill : null;
  isOpen = true;
  notify();
}

export function closeConsultationModal() {
  isOpen = false;
  notify();
}

export function clearConsultationPrefill() {
  prefill = null;
  notify();
}

export function setConsultationModal(open: boolean, nextPrefill?: ConsultationPrefill) {
  if (open && isConsultationPrefill(nextPrefill)) {
    prefill = nextPrefill;
  }
  isOpen = open;
  if (!open) {
    prefill = null;
  }
  notify();
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

let snapshot: { isOpen: boolean; prefill: ConsultationPrefill | null } = {
  isOpen,
  prefill,
};

function getSnapshot() {
  if (snapshot.isOpen !== isOpen || snapshot.prefill !== prefill) {
    snapshot = { isOpen, prefill };
  }
  return snapshot;
}

const serverSnapshot: { isOpen: boolean; prefill: ConsultationPrefill | null } = {
  isOpen: false,
  prefill: null,
};

export function useConsultationModal() {
  const state = useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot);
  return {
    isOpen: state.isOpen,
    prefill: state.prefill,
    openModal: openConsultationModal,
    closeModal: closeConsultationModal,
    clearPrefill: clearConsultationPrefill,
    setIsOpen: setConsultationModal,
  };
}

useConsultationModal.getState = () => ({
  isOpen,
  prefill,
  openModal: openConsultationModal,
  closeModal: closeConsultationModal,
  clearPrefill: clearConsultationPrefill,
  setIsOpen: setConsultationModal,
});
