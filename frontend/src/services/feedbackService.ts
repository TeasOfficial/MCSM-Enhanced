import FeedbackProgress from "@/components/FeedbackProgress.vue";
import { message, notification } from "ant-design-vue";
import { h, isVNode, type VNodeChild } from "vue";

type FeedbackType = "success" | "info" | "warning" | "error";

interface FeedbackConfig {
  content?: VNodeChild | string;
  message?: VNodeChild | string;
  description?: VNodeChild | string;
  duration?: number;
  key?: string | number;
  onClose?: () => void;
  type?: FeedbackType;
  [key: string]: unknown;
}

// Type-only parameter names are reported by the legacy no-unused-vars rule.
// eslint-disable-next-line no-unused-vars
type FeedbackDestroyer = (...args: [string | number]) => void;

let sequence = 0;
let installed = false;

function nextKey(prefix: string) {
  sequence += 1;
  return `mcs-feedback-${prefix}-${Date.now()}-${sequence}`;
}

function makeCloser(destroy: FeedbackDestroyer, targetKey: string | number) {
  let closed = false;
  return () => {
    if (closed) return;
    closed = true;
    destroy(targetKey);
  };
}

function timedMessage(
  type: FeedbackType,
  contentOrConfig: FeedbackConfig | VNodeChild | string,
  duration?: number,
  onClose?: () => void
) {
  const config: FeedbackConfig =
    typeof contentOrConfig === "object" && !isVNode(contentOrConfig)
      ? { ...(contentOrConfig as FeedbackConfig) }
      : { content: contentOrConfig };
  const effectiveDuration = config.duration ?? duration ?? 3;
  if (effectiveDuration <= 0) {
    return (message as any).open({
      ...config,
      type,
      duration: effectiveDuration,
      onClose
    });
  }

  const key = config.key ?? nextKey(type);
  const close = makeCloser((target) => (message as any).destroy(target), key);
  (message as any).open({
    ...config,
    key,
    type,
    duration: 0,
    content: h("div", { class: "feedback-message-live" }, [
      config.content,
      h(FeedbackProgress, {
        duration: effectiveDuration,
        onComplete: () => {
          config.onClose?.();
          close();
        }
      })
    ])
  });
  return close;
}

function timedNotification(
  type: FeedbackType,
  config: FeedbackConfig
) {
  const effectiveDuration = Number(config.duration ?? 4.5);
  if (effectiveDuration <= 0) {
    return (notification as any).open({ ...config, type, duration: effectiveDuration });
  }

  const key = config.key ?? nextKey(`notification-${type}`);
  const close = makeCloser((target) => (notification as any).destroy(target), key);
  (notification as any).open({
    ...config,
    key,
    type,
    duration: 0,
    description: h("div", {}, [
      config.description,
      h(FeedbackProgress, {
        duration: effectiveDuration,
        variant: "notification",
        onComplete: () => {
          config.onClose?.();
          close();
        }
      })
    ])
  });
  return close;
}

export function installFeedbackService() {
  if (installed) return;
  installed = true;

  const messageApi = message as any;
  const notificationApi = notification as any;

  for (const type of ["success", "info", "warning", "error"] as FeedbackType[]) {
    messageApi[type] = (content: FeedbackConfig | VNodeChild | string, duration?: number, onClose?: () => void) =>
      timedMessage(type, content, duration, onClose);
    notificationApi[type] = (config: FeedbackConfig) => timedNotification(type, config);
  }
  if (typeof messageApi.warn === "function") {
    messageApi.warn = messageApi.warning;
  }
}
