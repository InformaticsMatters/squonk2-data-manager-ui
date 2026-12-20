import { ProductDetailType } from "@/api/account-server";
import { getGetProductQueryKey } from "@/api/account-server/product";

import { Button, List, ListItem } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { eventNotices, Notifications } from "../../notifications";
import { StorageReasonEnum } from "../../protobuf/gen/merchant_storage_charge_message_pb";
import { type ChargeMessage, processingType, storageType } from "../../protobuf/protobuf";
import { AppScaffold } from "../../stories/decorators";
import { EventMessage } from "./EventMessage";

const processing: ChargeMessage = {
  coins: "12.5",
  name: "processing",
  ordinal: 1,
  product: "product-00000000-0000-4000-8000-000000000005",
  timestamp: "2026-12-20T10:15:00Z",
  type: processingType,
};

const storage: ChargeMessage = {
  bytes: "1,048,576",
  name: "storage",
  ordinal: 2,
  reason: StorageReasonEnum.DATASET,
  timestamp: "2026-12-20T10:16:00Z",
  type: storageType,
};

/** A client that already holds the product a processing charge names, so its project resolves. */
const client = new QueryClient();
client.setQueryData(getGetProductQueryKey(processing.product), {
  product: {
    claim: { id: "project-00000000-0000-4000-8000-000000000002", name: "Kinase screen" },
    product: { type: ProductDetailType.DATA_MANAGER_PROJECT_TIER_SUBSCRIPTION },
  },
});

/** Both kinds of event as rows of the event stream sidebar. */
export const SidebarRows = () => (
  <AppScaffold>
    <QueryClientProvider client={client}>
      <List dense sx={{ width: 400 }}>
        {[processing, storage].map((message) => (
          <ListItem key={message.ordinal}>
            <EventMessage message={message} />
          </ListItem>
        ))}
      </List>
    </QueryClientProvider>
  </AppScaffold>
);

/** Both kinds of event as notices. */
export const Notices = () => (
  <AppScaffold>
    <QueryClientProvider client={client}>
      <Button
        onClick={() => {
          eventNotices.event(<EventMessage message={processing} />, { hasAction: true });
          eventNotices.event(<EventMessage message={storage} />);
        }}
      >
        Announce events
      </Button>
      <Notifications />
    </QueryClientProvider>
  </AppScaffold>
);
