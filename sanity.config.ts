"use client";

import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { commentActions } from "@/sanity/actions/comment-actions";
import { publishWithPostedBy } from "@/sanity/actions/publish-with-posted-by";
import { dataset, projectId } from "@/sanity/env";
import { schemaTypes } from "@/sanity/schema";
import { structure } from "@/sanity/structure";

// Comments come from the site, and the settings are one document, so
// neither is offered under "Create".
const madeElsewhere = new Set(["comment", "commentSettings"]);

export default defineConfig({
  name: "macondo",
  title: "Macondo Games",
  projectId,
  dataset,
  basePath: "/admin",
  plugins: [structureTool({ structure })],
  schema: {
    types: schemaTypes,
    // The settings keep their template: the sidebar opens the document by
    // its ID, and the Studio makes it from the template the first time.
    templates: (previous) => previous.filter((template) => template.schemaType !== "comment"),
  },
  document: {
    newDocumentOptions: (previous) =>
      previous.filter((item) => !madeElsewhere.has(item.templateId)),
    actions: (previous, context) => {
      if (madeElsewhere.has(context.schemaType)) return commentActions(previous, context);
      if (context.schemaType === "post") {
        return previous.map((action) =>
          action.action === "publish" ? publishWithPostedBy(action) : action,
        );
      }
      return previous;
    },
  },
});
