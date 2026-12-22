import { Button, Container } from "@mui/material";
import NextError from "next/error";
import A from "next/link";

import { useFamilyRoute } from "../application/FamilyRouteResolution";
import { SessionLapsedAlert } from "../components/auth/SessionLapse";
import { BackIcon } from "../components/icons";
import { PageHead } from "../components/PageHead";
import { PlaintextViewer } from "../features/PlaintextViewer";
import { DatasetLoadError, DatasetResolutionBoundary } from "./DatasetResolutionBoundary";
import { datasetLinks, datasetListState, type DatasetRoute } from "./routes";
import { useDatasetVersionResolution } from "./useDatasetVersionResolution";
import { classifyDatasetVersionContent, type DatasetVersionContent } from "./viewerContent";

export type DatasetViewerProps = DatasetVersionContent;

export const DatasetViewer = (props: DatasetViewerProps) => {
  const familyRoute = useFamilyRoute();
  const route = familyRoute.localNotFound ? null : familyRoute.route;

  if (route?.kind !== "viewer") {
    return <NextError statusCode={404} />;
  }
  return (
    <Container maxWidth="xl">
      <ResolvedDatasetViewer content={props} route={route} />
    </Container>
  );
};

const ResolvedDatasetViewer = ({
  content,
  route,
}: {
  content: DatasetVersionContent;
  route: Extract<DatasetRoute, { kind: "viewer" }>;
}) => {
  const { datasetId, datasetVersion } = route;
  const { error, refetch, resolution } = useDatasetVersionResolution(datasetId, datasetVersion);

  return (
    <DatasetResolutionBoundary
      error={error}
      errorMessage="Dataset data could not be loaded. Retry this exact version."
      resolution={resolution}
      onRetry={() => void refetch()}
    >
      {({ version }, failure) => (
        <>
          <PageHead parts={[version.file_name, "Datasets"]} />
          {failure}
          {/* An explicit return leaves the viewer rather than stacking it in history, exactly as
              closing the route-driven dataset detail does. */}
          <Button
            replace
            component={A}
            href={datasetLinks.version(datasetId, datasetVersion, datasetListState(route))}
            startIcon={<BackIcon />}
            sx={{ marginTop: 2 }}
          >
            Back to dataset version
          </Button>
          <DatasetVersionContentView content={content} title={version.file_name} />
        </>
      )}
    </DatasetResolutionBoundary>
  );
};

const DatasetVersionContentView = ({
  content,
  title,
}: {
  content: DatasetVersionContent;
  title: string;
}) => {
  const outcome = classifyDatasetVersionContent(content);
  switch (outcome.kind) {
    case "content":
      return <PlaintextViewer {...outcome.content} compressed title={title} />;
    // A version that will not be delivered is stated in the Data Manager's own words, which are
    // what separate a version that is not there from one this caller may not read. The page's own
    // answer already stands in where the Data Manager accounted for nothing.
    case "unavailable":
      return <NextError statusCode={outcome.statusCode} title={outcome.statusMessage} />;
    case "session-lapsed":
      return (
        <SessionLapsedAlert sx={{ marginTop: 2 }}>
          Your session has expired, so this version could not be loaded. Sign in again to see it;
          nothing about the dataset has changed.
        </SessionLapsedAlert>
      );
    case "recoverable":
      return (
        <DatasetLoadError
          message="Dataset content could not be loaded. Retry this exact version."
          sx={{ marginTop: 2 }}
          onRetry={() => globalThis.location.reload()}
        />
      );
    case "failed":
      return (
        <NextError statusCode={outcome.statusCode} title={outcome.statusMessage || undefined} />
      );
  }
};
