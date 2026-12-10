"use client";

import type { ComponentProps } from "react";
import { trackEvent } from "@/lib/analytics";

// GA4's own download tracking matches a file extension in the address. The
// press zips are served from /press/download/*, and its list leaves out PNG,
// so the kit's files are counted here instead. It does nothing without consent.
export function DownloadLink({
  file,
  onClick,
  ...props
}: ComponentProps<"a"> & {
  // The file's name, or its path: only the name is sent.
  file: string;
  href: string;
}) {
  const name = file.slice(file.lastIndexOf("/") + 1);

  return (
    <a
      {...props}
      onClick={(event) => {
        trackEvent("file_download", {
          file_name: name,
          file_extension: name.slice(name.lastIndexOf(".") + 1),
          link_url: new URL(props.href, location.href).href,
        });
        onClick?.(event);
      }}
    />
  );
}
