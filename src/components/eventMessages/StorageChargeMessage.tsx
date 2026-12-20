import { filesize } from "filesize";

import { StorageReasonEnum } from "../../protobuf/gen/merchant_storage_charge_message_pb";

export interface StorageChargeMessageProps {
  name: string;
  bytes: string;
  reason: StorageReasonEnum;
}

/** What a storage charge said, as one sentence. */
export const StorageChargeMessage = ({ bytes, reason }: StorageChargeMessageProps) => {
  const parsedBytes = Number.parseInt(bytes.replace(/,/gu, ""), 10);

  return (
    <>
      {reason === StorageReasonEnum.DATASET ? "Dataset" : "Project"} storage charge of{" "}
      {filesize(parsedBytes)}.
    </>
  );
};
