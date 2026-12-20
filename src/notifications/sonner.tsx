import { type CSSProperties, type ReactNode } from "react";

import { Alert, type AlertColor } from "@mui/material";
import { toast, Toaster } from "sonner";

/**
 * The only module that knows notifications are drawn by Sonner. Everything else speaks in regions
 * and notifications, so replacing the library means rewriting this file and nothing outside it.
 */

export type Region = "event-notices" | "feedback";

export interface NotificationRequest {
  content: ReactNode;
  /** Milliseconds the notification stays on screen. */
  duration: number;
  /** `false` for content that carries its own icon in place of the severity's. */
  icon?: false;
  /** Showing a notification with the id of one still on screen replaces it in place. */
  id?: string;
  /** Called when the reader dismisses the notification, not when it times out or is replaced. */
  onDismiss?: () => void;
  severity: AlertColor;
}

const WIDTH = "400px";

export const showNotification = (
  region: Region,
  { content, duration, icon, id, onDismiss, severity }: NotificationRequest,
) =>
  toast.custom(
    (toastId) => (
      <Alert
        icon={icon}
        severity={severity}
        sx={{
          bgcolor: "background.paper",
          width: "var(--width)",
          // Sonner's own narrow-screen width only applies to the toasts it styles itself.
          maxWidth: "calc(100vw - 32px)",
          "& .MuiAlert-message": { flexGrow: 1 },
        }}
        variant="outlined"
        onClose={() => {
          // Said before Sonner hears it: Sonner dismisses a frame later, and anything replacing
          // the notification in between would bring it back.
          onDismiss?.();
          toast.dismiss(toastId);
        }}
      >
        {content}
      </Alert>
    ),
    { duration, id, onDismiss, toasterId: region },
  );

const regionStyle = { "--width": WIDTH } as CSSProperties;

/** Both corners notifications appear in. Mounted once, inside the providers a notification renders with. */
export const NotificationRegions = () => (
  <>
    <Toaster
      containerAriaLabel="Feedback"
      hotkey={["altKey", "KeyT"]}
      id="feedback"
      position="bottom-left"
      style={regionStyle}
    />
    <Toaster
      containerAriaLabel="Event notices"
      hotkey={["altKey", "shiftKey", "KeyT"]}
      id="event-notices"
      position="bottom-right"
      style={regionStyle}
    />
  </>
);
