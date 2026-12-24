export type ToastAction = { label: string; onClick: () => void };
export type Toast = { id: number; message: string; tone: "info" | "error"; action?: ToastAction };

class ToastStore {
  list = $state<Toast[]>([]);
  #id = 0;

  show(message: string, tone: Toast["tone"] = "info", ms = 4000, action?: ToastAction) {
    const id = ++this.#id;
    this.list = [...this.list.slice(-2), { id, message, tone, action }];
    setTimeout(() => this.dismiss(id), ms);
  }

  dismiss(id: number) {
    this.list = this.list.filter((t) => t.id !== id);
  }
}

export const toasts = new ToastStore();
