import { Box, List, ListItem, Typography } from "@mui/material";

import { useEventStream } from "../../state/eventStream";
import { EventMessage } from "../eventMessages/EventMessage";

/**
 * Displays a list of events sorted by timestamp (newest first)
 */
export const EventList = () => {
  const { events } = useEventStream();

  if (events.length === 0) {
    return (
      <Box sx={{ p: 2, textAlign: "center" }}>
        <Typography sx={{ color: "text.secondary" }} variant="body2">
          No events to display
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ maxHeight: "100%", overflow: "auto" }}>
      <Typography sx={{ p: 1, fontWeight: "bold" }} variant="subtitle2">
        Events ({events.length})
      </Typography>
      <List dense>
        {events.map((event) => (
          <ListItem key={`${event.timestamp}-${event.ordinal}`} sx={{ mb: 1, borderRadius: 1 }}>
            <EventMessage message={event} />
          </ListItem>
        ))}
      </List>
    </Box>
  );
};
