import { downloads } from "@/components/press/kit/assets";
import { downloadZip } from "@/app/(site)/press/download/zip";

export function GET() {
  return downloadZip(downloads.screenshots);
}
