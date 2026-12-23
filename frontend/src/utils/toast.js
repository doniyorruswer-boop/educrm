import { toast as sonnerToast } from "vue-sonner";

import { TIME_CONSTANTS } from "@/constants/time.constants";
import { UI_MESSAGES } from "@/constants/ui.constants";

function normalizeToastParams(message, title, duration, defaultTitle, defaultDuration) {
  let primaryText = "";
  let descriptionText = undefined;
  let dur = duration !== undefined ? duration : defaultDuration;

  if (typeof message === "object" && message !== null) {
    primaryText = message.title || defaultTitle || message.message || "";
    descriptionText = message.title ? message.message : undefined;
    dur = message.duration !== undefined ? message.duration : dur;
  } else if (title) {
    // Both message and title provided: title is header, message is description
    primaryText = title;
    descriptionText = message;
  } else {
    // Only message provided
    primaryText = message;
  }

  return {
    primaryText,
    options: {
      description: descriptionText,
      duration: dur,
    },
  };
}

export const toast = {
  show(options) {
    if (typeof options === "string") {
      return sonnerToast(options, { duration: TIME_CONSTANTS.TOAST_DURATION.DEFAULT });
    }
    const type = options.type || "info";
    const duration =
      options.duration !== undefined ? options.duration : TIME_CONSTANTS.TOAST_DURATION.DEFAULT;
    const defaultTitle =
      type === "success"
        ? UI_MESSAGES.TOAST_TITLE_SUCCESS
        : type === "error"
          ? UI_MESSAGES.TOAST_TITLE_ERROR
          : type === "warning"
            ? UI_MESSAGES.TOAST_TITLE_WARNING
            : UI_MESSAGES.TOAST_TITLE_INFO;

    const { primaryText, options: sonnerOpts } = normalizeToastParams(
      options.message,
      options.title,
      duration,
      defaultTitle,
      duration
    );

    const fn = sonnerToast[type] || sonnerToast;
    return fn(primaryText, sonnerOpts);
  },

  success(message, title, duration) {
    const { primaryText, options } = normalizeToastParams(
      message,
      title,
      duration,
      UI_MESSAGES.TOAST_TITLE_SUCCESS,
      TIME_CONSTANTS.TOAST_DURATION.DEFAULT
    );
    return sonnerToast.success(primaryText, options);
  },

  error(message, title, duration) {
    const { primaryText, options } = normalizeToastParams(
      message,
      title,
      duration,
      UI_MESSAGES.TOAST_TITLE_ERROR,
      TIME_CONSTANTS.TOAST_DURATION.ERROR
    );
    return sonnerToast.error(primaryText, options);
  },

  warning(message, title, duration) {
    const { primaryText, options } = normalizeToastParams(
      message,
      title,
      duration,
      UI_MESSAGES.TOAST_TITLE_WARNING,
      TIME_CONSTANTS.TOAST_DURATION.WARNING
    );
    return sonnerToast.warning(primaryText, options);
  },

  info(message, title, duration) {
    const { primaryText, options } = normalizeToastParams(
      message,
      title,
      duration,
      UI_MESSAGES.TOAST_TITLE_INFO,
      TIME_CONSTANTS.TOAST_DURATION.DEFAULT
    );
    return sonnerToast.info(primaryText, options);
  },

  remove(id) {
    return sonnerToast.dismiss(id);
  },

  clear() {
    return sonnerToast.dismiss();
  },

  // Expose raw sonner toast methods for advanced use cases (promise, custom, etc.)
  raw: sonnerToast,
};

export function useToast() {
  return toast;
}

export default toast;
