import { type ReactNode } from "react";

import { Box, Typography } from "@mui/material";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";

import { DATE_FORMAT, TIME_FORMAT } from "../../constants/datetimes";
import { type ChargeMessage, processingType, storageType } from "../../protobuf/protobuf";
import { ProcessingIcon, StorageIcon } from "../icons";
import { ProcessingChargeMessage } from "./ProcessingChargeMessage";
import { StorageChargeMessage } from "./StorageChargeMessage";

dayjs.extend(utc);

const kinds = {
  [processingType]: { icon: <ProcessingIcon fontSize="small" />, title: "Processing charge" },
  [storageType]: { icon: <StorageIcon fontSize="small" />, title: "Storage charge" },
};

const Body = ({ message }: { message: ChargeMessage }): ReactNode => {
  switch (message.type) {
    case processingType:
      return <ProcessingChargeMessage {...message} />;
    case storageType:
      return <StorageChargeMessage {...message} />;
  }
};

/**
 * One event, as both its notice and its row in the event stream sidebar show it: what kind of event
 * it was, what it said in one line, and when.
 */
export const EventMessage = ({ message }: { message: ChargeMessage }) => {
  const { icon, title } = kinds[message.type];
  const time = dayjs.utc(message.timestamp).local();

  return (
    <Box sx={{ display: "flex", gap: 1.5 }}>
      <Box sx={{ color: "info.main", display: "flex", pt: 0.25 }}>{icon}</Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography component="h3" variant="subtitle2">
          {title}
        </Typography>
        <Typography variant="body2">
          <Body message={message} />
        </Typography>
        <Typography sx={{ color: "text.secondary" }} variant="caption">
          {time.format(TIME_FORMAT)} • {time.format(DATE_FORMAT)}
        </Typography>
      </Box>
    </Box>
  );
};
