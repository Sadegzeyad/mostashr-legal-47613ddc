import { useSyncExternalStore } from "react";

let isOpen = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export function openFeedbackModal() {
  isOpen = true;
  notify();
}

export function closeFeedbackModal() {
  isOpen = false;
  notify();
}

export function setFeedbackModal(open: boolean) {
  isOpen = open;
  notify();
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function getSnapshot() {
  return isOpen;
}

export function useFeedbackModal() {
  const open = useSyncExternalStore(subscribe, getSnapshot, () => false);
  return {
    isOpen: open,
    openModal: openFeedbackModal,
    closeModal: closeFeedbackModal,
    setIsOpen: setFeedbackModal,
  };
}

useFeedbackModal.getState = () => ({
  isOpen,
  openModal: openFeedbackModal,
  closeModal: closeFeedbackModal,
  setIsOpen: setFeedbackModal,
});
