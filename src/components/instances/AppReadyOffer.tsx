import { useState } from "react";

import { type InstanceGetResponse } from "@/api/data-manager";

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Typography,
} from "@mui/material";

import { ExternalLinkIcon } from "../icons";
import { DefinitionKindIcon } from "../kindIcons";

export interface AppReadyOfferProps {
  /** The application's own name, or `undefined` while its read has not answered. */
  applicationName: string | undefined;
  /** Whether the instance has been read since this page opened, rather than only from the cache. */
  fetchedOnThisPage: boolean;
  /** The latest read of the instance, which carries its URL once the application is ready. */
  instance: Pick<InstanceGetResponse, "name" | "url">;
}

// React applies `autoFocus` only to form controls, and Open is a link, so the link is focused as it
// attaches. The callback is stable, so a later render (each poll of the instance) never refocuses
// it and steals focus back from wherever the user has moved it.
const focusOnAttach = (element: HTMLElement | null) => element?.focus();

/**
 * Offers to open an application the moment it becomes ready. Starting an application blocks the
 * user's work, unlike a job whose wait is the work, so the moment it can be opened is announced
 * rather than left to an Open button appearing quietly on the card.
 *
 * Only an application watched while it started is offered: one already ready when the page first
 * fetched it is opened from its card like any other. A declined offer is not made again.
 */
export const AppReadyOffer = ({
  applicationName,
  fetchedOnThisPage,
  instance,
}: AppReadyOfferProps) => {
  // Decided by the first read fetched on this page. A read left in the cache by the Results list may
  // predate the application becoming ready, so it decides nothing.
  const [offer, setOffer] = useState<"declined" | "never" | "undecided" | "watching">("undecided");
  if (offer === "undecided" && fetchedOnThisPage) {
    setOffer(instance.url === undefined ? "watching" : "never");
  }

  if (offer !== "watching" || instance.url === undefined) {
    return null;
  }

  const close = () => setOffer("declined");

  return (
    <Dialog fullWidth open aria-labelledby="app-ready-title" maxWidth="xs" onClose={close}>
      <DialogTitle id="app-ready-title">
        <Typography
          component="span"
          sx={{ alignItems: "center", display: "inline-flex", gap: 1 }}
          variant="h3"
        >
          <DefinitionKindIcon kind="application" />
          {instance.name} is ready
        </Typography>
      </DialogTitle>
      <DialogContent>
        <DialogContentText>
          Your {applicationName === undefined ? "application" : <strong>{applicationName}</strong>}{" "}
          has started and is ready to use.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Not now</Button>
        <Button
          href={instance.url}
          ref={focusOnAttach}
          rel="noopener noreferrer"
          startIcon={<ExternalLinkIcon />}
          target="_blank"
          variant="contained"
          onClick={close}
        >
          Open
        </Button>
      </DialogActions>
    </Dialog>
  );
};
