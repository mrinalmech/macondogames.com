import type { StructureResolver } from "sanity/structure";
import { commentStatuses } from "@/sanity/schema/comment";

// The Studio's sidebar: posts, then comments sorted by what they wait for,
// then the one settings document.
export const structure: StructureResolver = (S) =>
  S.list()
    .title("Content")
    .items([
      S.documentTypeListItem("post").title("Posts"),
      S.listItem()
        .title("Comments")
        .id("comments")
        .child(
          S.list()
            .title("Comments")
            .items([
              ...commentStatuses.map(({ title, value }) =>
                S.listItem()
                  .title(title)
                  .id(value)
                  .child(
                    S.documentList()
                      .title(title)
                      .schemaType("comment")
                      .apiVersion("2026-11-12")
                      .filter('_type == "comment" && status == $status')
                      .params({ status: value })
                      .defaultOrdering([{ field: "_createdAt", direction: "desc" }])
                      // New comments come from the site, never from here.
                      .initialValueTemplates([]),
                  ),
              ),
              S.divider(),
              S.listItem()
                .title("All comments")
                .id("all")
                .child(
                  S.documentList()
                    .title("All comments")
                    .schemaType("comment")
                    .apiVersion("2026-11-12")
                    .filter('_type == "comment"')
                    .defaultOrdering([{ field: "_createdAt", direction: "desc" }])
                    .initialValueTemplates([]),
                ),
            ]),
        ),
      S.listItem()
        .title("Comment settings")
        .id("commentSettings")
        .child(
          S.document()
            .schemaType("commentSettings")
            .documentId("commentSettings")
            .title("Comment settings"),
        ),
    ]);
