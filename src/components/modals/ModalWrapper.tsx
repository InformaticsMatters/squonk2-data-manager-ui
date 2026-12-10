import { type ReactNode, useEffect, useState } from "react";

import {
  alpha,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
} from "@mui/material";

import { CloseIcon } from "../icons";
import { ReasonsRestatedHere } from "../results/CapabilityReasons";
import { SlideUpTransition } from "../SlideUpTransition";
import { type BaseModalWrapperProps } from "./types";

export interface ModalWrapperProps extends BaseModalWrapperProps {
  children: ReactNode;
  /**
   * Called when the primary action is clicked
   */
  onSubmit?: () => void;

  /**
   * Text of the primary action button
   */
  submitText?: string;
  /**
   * Icon of the primary action, placed before its text. Every primary action has one.
   */
  submitIcon?: ReactNode;
  /**
   * Icon placed before the title.
   */
  titleIcon?: ReactNode;
  /**
   * Whether the primary action should be in a disabled state.
   */
  submitDisabled?: boolean;
  /**
   * Text to be displayed as the close text button. Defaylt is "Close"
   */
  closeText?: string;
  /**
   * Locks the content behind a scrim showing a spinner, this text, and the time elapsed, while work
   * it started is in flight. The content stays mounted underneath, so nothing entered is lost.
   */
  loadingLabel?: string;
}

/** Whole seconds as `m:ss`. */
const formatElapsed = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * Covers the content while work it started is in flight, saying what is happening and for how
 * long. Time is counted from when the scrim appears, so each new piece of work starts at zero.
 */
const LoadingScrim = ({ label }: { label: string }) => {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setSeconds((seconds) => seconds + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <Box
      sx={(theme) => ({
        alignItems: "center",
        backgroundColor: alpha(theme.palette.background.paper, 0.75),
        display: "flex",
        flexDirection: "column",
        gap: 1,
        inset: 0,
        justifyContent: "center",
        position: "absolute",
        // Above anything positioned inside the content, such as a form's outlined fields.
        zIndex: 1,
      })}
    >
      <CircularProgress aria-label={label} />
      <Typography sx={{ color: "primary.main", fontWeight: 500 }}>{label}</Typography>
      <Typography
        sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums" }}
        variant="body2"
      >
        {formatElapsed(seconds)}
      </Typography>
    </Box>
  );
};

/**
 * Generic modal component with submit action
 */
export const ModalWrapper: React.FC<ModalWrapperProps> = ({
  id,
  title,
  submitText,
  submitIcon,
  titleIcon,
  submitDisabled,
  closeText = "Close",
  loadingLabel,
  children,
  open,
  onClose,
  onSubmit,
  DialogProps,
}) => {
  return (
    <Dialog
      {...DialogProps}
      aria-labelledby={`${id}-title`}
      open={open}
      slots={{ transition: SlideUpTransition }}
      onClose={onClose}
    >
      <DialogTitle id={`${id}-title`}>
        <Typography
          component="span"
          sx={{ alignItems: "center", display: "inline-flex", gap: 1 }}
          variant="h3"
        >
          {titleIcon}
          {title}
        </Typography>
        <IconButton
          size="small"
          sx={(theme) => ({
            zIndex: theme.zIndex.appBar + 1,
            position: "absolute",
            right: theme.spacing(2),
            top: theme.spacing(1.5),
            color: "text.primary",
          })}
          onClick={onClose}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      {/* A dialog covers the page it opened over, so whatever that page stated once above its
          controls is restated by the controls in here. */}
      {/* The wrapper takes DialogContent's place in the paper's column so the scrim covers exactly
          the content, between the title and the actions. */}
      <Box
        sx={{
          display: "flex",
          flex: "1 1 auto",
          flexDirection: "column",
          minHeight: 0,
          position: "relative",
        }}
      >
        {/* MUI drops this padding only when the content directly follows the title, which the
            wrapper prevents, so it is dropped here instead. */}
        <DialogContent inert={loadingLabel !== undefined} sx={{ pt: 0 }}>
          <ReasonsRestatedHere>{children}</ReasonsRestatedHere>
        </DialogContent>
        {loadingLabel !== undefined && <LoadingScrim label={loadingLabel} />}
      </Box>
      <DialogActions>
        <Button onClick={onClose}>{closeText}</Button>
        {!!onSubmit && (
          <Button
            color="primary"
            disabled={submitDisabled}
            startIcon={submitIcon}
            onClick={onSubmit}
          >
            {submitText}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};
