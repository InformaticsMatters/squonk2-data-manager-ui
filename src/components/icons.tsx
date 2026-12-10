import { SvgIcon, type SvgIconProps } from "@mui/material";
import {
  Activity,
  AppWindow,
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Ban,
  BookOpen,
  ChartColumn,
  ChartLine,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleMinus,
  CircleQuestionMark,
  CircleStop,
  CircleUser,
  CircleX,
  Clock,
  CloudUpload,
  Cog,
  Coins,
  Container,
  Copy,
  Cpu,
  createLucideIcon,
  CreditCard,
  Database,
  DatabasePlus,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  File,
  FileArchive,
  FileBraces,
  FileImage,
  FilePlus2,
  FileSpreadsheet,
  FileSymlink,
  FileText,
  FileUp,
  Folder,
  FolderKanban,
  FolderPlus,
  Globe,
  HardDrive,
  Heading,
  Hourglass,
  House,
  Info,
  KeyRound,
  Landmark,
  LetterText,
  ListChecks,
  LoaderCircle,
  Lock,
  LogIn,
  LogOut,
  type LucideIcon,
  Monitor,
  Moon,
  Notebook,
  Paperclip,
  Pencil,
  PencilLine,
  Play,
  Plus,
  Receipt,
  RefreshCw,
  Repeat,
  RotateCw,
  Save,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Square,
  SquareCheck,
  SquareFunction,
  SquareMinus,
  SquareTerminal,
  Star,
  Sun,
  SunMoon,
  TableProperties,
  Tag,
  TextCursorInput,
  Timer,
  Trash2,
  TrendingUp,
  TriangleAlert,
  Undo2,
  Unlink,
  User,
  UserPen,
  Workflow,
  Wrench,
  X,
} from "lucide-react";

import { type ConceptKey, moleculeNode, strokeWidth } from "./iconConcepts";

/** A ring with a substituent, for chemistry: Lucide has no molecule glyph. */
export const Molecule = /*#__PURE__*/ createLucideIcon("molecule", moleculeNode);

/**
 * A concept's icon, as a Material UI `SvgIcon`: `fontSize`, `color`, `sx` and `titleAccess` behave as
 * they do for any Material icon, and the icon sizes with the text around it.
 *
 * Lucide draws with a stroke, so the fill `SvgIcon` applies is switched off. The stroke does not scale:
 * it is the design's `strokeWidth` in screen pixels at every size.
 */
const conceptIcon = (glyph: LucideIcon, concept: ConceptKey) => {
  const Icon = ({ sx, ...props }: SvgIconProps) => (
    <SvgIcon
      inheritViewBox
      component={glyph}
      sx={[
        { fill: "none", strokeWidth, "& *": { vectorEffect: "non-scaling-stroke" } },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...props}
    />
  );
  Icon.displayName = `${concept}Icon`;
  // Material UI recognises its own icons by this marker, e.g. to size an adornment.
  Icon.muiName = SvgIcon.muiName;
  return Icon;
};

// Places and resources
export const HomeIcon = /*#__PURE__*/ conceptIcon(House, "home");
export const DocumentationIcon = /*#__PURE__*/ conceptIcon(BookOpen, "documentation");
export const OrganisationIcon = /*#__PURE__*/ conceptIcon(Landmark, "organisation");
export const AdministrationIcon = /*#__PURE__*/ conceptIcon(Settings, "administration");
export const UnitIcon = /*#__PURE__*/ conceptIcon(Container, "unit");
export const PersonalUnitIcon = /*#__PURE__*/ conceptIcon(User, "personalUnit");
export const PersonIcon = /*#__PURE__*/ conceptIcon(User, "person");
export const ProjectIcon = /*#__PURE__*/ conceptIcon(FolderKanban, "project");
export const DatasetIcon = /*#__PURE__*/ conceptIcon(Database, "dataset");
export const SubscriptionIcon = /*#__PURE__*/ conceptIcon(CreditCard, "subscription");
export const AccessIcon = /*#__PURE__*/ conceptIcon(KeyRound, "access");
export const ChargesIcon = /*#__PURE__*/ conceptIcon(Receipt, "charges");
export const ProcessingIcon = /*#__PURE__*/ conceptIcon(Cpu, "processing");
export const StorageIcon = /*#__PURE__*/ conceptIcon(HardDrive, "storage");
export const CoinsIcon = /*#__PURE__*/ conceptIcon(Coins, "coins");
export const UsageIcon = /*#__PURE__*/ conceptIcon(ChartColumn, "usage");
export const BurnRateIcon = /*#__PURE__*/ conceptIcon(TrendingUp, "burnRate");
export const PredictedSpendIcon = /*#__PURE__*/ conceptIcon(ChartLine, "predictedSpend");
export const AccountIcon = /*#__PURE__*/ conceptIcon(CircleUser, "account");
export const EventStreamIcon = /*#__PURE__*/ conceptIcon(Activity, "eventStream");

// Project sections
export const FilesIcon = /*#__PURE__*/ conceptIcon(Folder, "files");
export const RunIcon = /*#__PURE__*/ conceptIcon(Play, "run");
export const ResultsIcon = /*#__PURE__*/ conceptIcon(ListChecks, "results");
export const ManageIcon = /*#__PURE__*/ conceptIcon(Wrench, "manage");

// Definitions and results
export const WorkflowIcon = /*#__PURE__*/ conceptIcon(Workflow, "workflow");
export const ApplicationIcon = /*#__PURE__*/ conceptIcon(AppWindow, "application");
export const JobIcon = /*#__PURE__*/ conceptIcon(SquareFunction, "job");
export const TaskIcon = /*#__PURE__*/ conceptIcon(Cog, "task");
export const ExitCodeIcon = /*#__PURE__*/ conceptIcon(SquareTerminal, "exitCode");
export const LogsIcon = /*#__PURE__*/ conceptIcon(ScrollText, "logs");
export const TimeIcon = /*#__PURE__*/ conceptIcon(Clock, "time");
export const DurationIcon = /*#__PURE__*/ conceptIcon(Timer, "duration");

// Status
export const QueuedIcon = /*#__PURE__*/ conceptIcon(CircleDashed, "queued");
export const RunningIcon = /*#__PURE__*/ conceptIcon(LoaderCircle, "running");
export const DeletingIcon = /*#__PURE__*/ conceptIcon(CircleMinus, "deleting");
export const SucceededIcon = /*#__PURE__*/ conceptIcon(CircleCheck, "succeeded");
export const FailedIcon = /*#__PURE__*/ conceptIcon(CircleX, "failed");
export const StoppedIcon = /*#__PURE__*/ conceptIcon(CircleStop, "stopped");
export const UnknownIcon = /*#__PURE__*/ conceptIcon(CircleQuestionMark, "unknown");
export const AvailableIcon = /*#__PURE__*/ conceptIcon(Check, "available");
export const UnavailableIcon = /*#__PURE__*/ conceptIcon(Ban, "unavailable");

// Severity (alerts)
export const InfoIcon = /*#__PURE__*/ conceptIcon(Info, "info");
export const SuccessIcon = /*#__PURE__*/ conceptIcon(CircleCheck, "success");
export const WarningIcon = /*#__PURE__*/ conceptIcon(TriangleAlert, "warning");
export const ErrorIcon = /*#__PURE__*/ conceptIcon(CircleAlert, "error");

// Roles and privacy
export const AdministratorIcon = /*#__PURE__*/ conceptIcon(ShieldCheck, "administrator");
export const EditorIcon = /*#__PURE__*/ conceptIcon(UserPen, "editor");
export const ObserverIcon = /*#__PURE__*/ conceptIcon(Eye, "observer");
export const CreatorIcon = /*#__PURE__*/ conceptIcon(Sparkles, "creator");
export const EvaluationIcon = /*#__PURE__*/ conceptIcon(Hourglass, "evaluation");
export const PrivateIcon = /*#__PURE__*/ conceptIcon(Lock, "private");
export const PublicIcon = /*#__PURE__*/ conceptIcon(Globe, "public");

// Files and their kinds
export const DirectoryIcon = /*#__PURE__*/ conceptIcon(Folder, "directory");
export const ManagedFileIcon = /*#__PURE__*/ conceptIcon(FileSymlink, "managedFile");
export const UnmanagedFileIcon = /*#__PURE__*/ conceptIcon(File, "unmanagedFile");
export const FileIcon = /*#__PURE__*/ conceptIcon(File, "file");
export const TextFileIcon = /*#__PURE__*/ conceptIcon(FileText, "textFile");
export const TableFileIcon = /*#__PURE__*/ conceptIcon(FileSpreadsheet, "tableFile");
export const StructuredFileIcon = /*#__PURE__*/ conceptIcon(FileBraces, "structuredFile");
export const ArchiveFileIcon = /*#__PURE__*/ conceptIcon(FileArchive, "archiveFile");
export const ImageFileIcon = /*#__PURE__*/ conceptIcon(FileImage, "imageFile");
export const NotebookFileIcon = /*#__PURE__*/ conceptIcon(Notebook, "notebookFile");
export const MoleculeIcon = /*#__PURE__*/ conceptIcon(Molecule, "molecule");
export const ValueIcon = /*#__PURE__*/ conceptIcon(TextCursorInput, "value");
export const MarkdownViewerIcon = /*#__PURE__*/ conceptIcon(Heading, "markdownViewer");
export const TextViewerIcon = /*#__PURE__*/ conceptIcon(LetterText, "textViewer");
export const BrowserViewerIcon = /*#__PURE__*/ conceptIcon(Monitor, "browserViewer");
export const SchemaIcon = /*#__PURE__*/ conceptIcon(TableProperties, "schema");
export const LabelIcon = /*#__PURE__*/ conceptIcon(Tag, "label");

// Actions
export const AddIcon = /*#__PURE__*/ conceptIcon(Plus, "add");
export const CreateDirectoryIcon = /*#__PURE__*/ conceptIcon(FolderPlus, "createDirectory");
export const UploadFileIcon = /*#__PURE__*/ conceptIcon(FileUp, "uploadFile");
export const UploadDatasetIcon = /*#__PURE__*/ conceptIcon(CloudUpload, "uploadDataset");
export const NewVersionIcon = /*#__PURE__*/ conceptIcon(FilePlus2, "newVersion");
export const CreateDatasetIcon = /*#__PURE__*/ conceptIcon(DatabasePlus, "createDataset");
export const AttachIcon = /*#__PURE__*/ conceptIcon(Paperclip, "attach");
export const DetachIcon = /*#__PURE__*/ conceptIcon(Unlink, "detach");
export const DeleteIcon = /*#__PURE__*/ conceptIcon(Trash2, "delete");
export const RenameIcon = /*#__PURE__*/ conceptIcon(PencilLine, "rename");
export const EditIcon = /*#__PURE__*/ conceptIcon(Pencil, "edit");
export const SaveIcon = /*#__PURE__*/ conceptIcon(Save, "save");
export const ClearIcon = /*#__PURE__*/ conceptIcon(Eraser, "clear");
export const RestoreIcon = /*#__PURE__*/ conceptIcon(Undo2, "restore");
export const DownloadIcon = /*#__PURE__*/ conceptIcon(Download, "download");
export const CopyIcon = /*#__PURE__*/ conceptIcon(Copy, "copy");
export const RefreshIcon = /*#__PURE__*/ conceptIcon(RefreshCw, "refresh");
export const RetryIcon = /*#__PURE__*/ conceptIcon(RotateCw, "retry");
export const RerunIcon = /*#__PURE__*/ conceptIcon(Repeat, "rerun");
export const StopIcon = /*#__PURE__*/ conceptIcon(Square, "stop");
export const ArchiveIcon = /*#__PURE__*/ conceptIcon(Archive, "archive");
export const UnarchiveIcon = /*#__PURE__*/ conceptIcon(ArchiveRestore, "unarchive");
export const FavouriteIcon = /*#__PURE__*/ conceptIcon(Star, "favourite");
export const SearchIcon = /*#__PURE__*/ conceptIcon(Search, "search");
export const ExternalLinkIcon = /*#__PURE__*/ conceptIcon(ExternalLink, "externalLink");
export const SignInIcon = /*#__PURE__*/ conceptIcon(LogIn, "signIn");
export const SignOutIcon = /*#__PURE__*/ conceptIcon(LogOut, "signOut");
export const MoveUpIcon = /*#__PURE__*/ conceptIcon(ArrowUp, "moveUp");
export const MoveDownIcon = /*#__PURE__*/ conceptIcon(ArrowDown, "moveDown");

// Navigation and controls
export const BackIcon = /*#__PURE__*/ conceptIcon(ArrowLeft, "back");
export const ContainsIcon = /*#__PURE__*/ conceptIcon(ArrowRight, "contains");
export const PreviousIcon = /*#__PURE__*/ conceptIcon(ChevronLeft, "previous");
export const NextIcon = /*#__PURE__*/ conceptIcon(ChevronRight, "next");
export const ExpandIcon = /*#__PURE__*/ conceptIcon(ChevronDown, "expand");
export const CollapseIcon = /*#__PURE__*/ conceptIcon(ChevronUp, "collapse");
export const DropdownIcon = /*#__PURE__*/ conceptIcon(ChevronDown, "dropdown");
export const CloseIcon = /*#__PURE__*/ conceptIcon(X, "close");
export const CheckIcon = /*#__PURE__*/ conceptIcon(Check, "check");
export const SortIcon = /*#__PURE__*/ conceptIcon(ArrowDown, "sort");
export const CheckboxIcon = /*#__PURE__*/ conceptIcon(Square, "checkbox");
export const CheckboxCheckedIcon = /*#__PURE__*/ conceptIcon(SquareCheck, "checkboxChecked");
export const CheckboxPartialIcon = /*#__PURE__*/ conceptIcon(SquareMinus, "checkboxPartial");
export const RadioIcon = /*#__PURE__*/ conceptIcon(Circle, "radio");
export const RadioCheckedIcon = /*#__PURE__*/ conceptIcon(CircleDot, "radioChecked");

// Colour schemes
export const LightModeIcon = /*#__PURE__*/ conceptIcon(Sun, "lightMode");
export const SystemModeIcon = /*#__PURE__*/ conceptIcon(SunMoon, "systemMode");
export const DarkModeIcon = /*#__PURE__*/ conceptIcon(Moon, "darkMode");
