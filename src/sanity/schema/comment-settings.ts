import { defineField, defineType } from "sanity";

// One document, commentSettings: the rules a new comment meets. Without it
// the site uses the initial values below (lib/comments/rules.ts).
export const commentSettings = defineType({
  name: "commentSettings",
  title: "Comment settings",
  type: "document",
  fields: [
    defineField({
      name: "autoApprove",
      title: "Approve returning commenters",
      type: "boolean",
      description:
        "Post a comment at once when its email address already has an approved comment. Anyone can type someone else's address, so turn this off if it is abused.",
      initialValue: true,
    }),
    defineField({
      name: "maxLinks",
      title: "Most links",
      type: "number",
      description: "A comment with more links than this waits for approval.",
      initialValue: 2,
      validation: (rule) => rule.min(0).integer(),
    }),
    defineField({
      name: "holdWords",
      title: "Hold for approval",
      type: "array",
      of: [{ type: "string" }],
      description:
        "A comment whose name, email, website, or text contains one of these words or addresses waits for approval. Matching ignores case.",
      options: { layout: "tags" },
    }),
    defineField({
      name: "closeAfterDays",
      title: "Close comments after",
      type: "number",
      description:
        "Days after a post is published. Leave empty to keep comments open. A post can close earlier on its own.",
      validation: (rule) => rule.min(1).integer(),
    }),
  ],
  preview: {
    prepare: () => ({ title: "Comment settings" }),
  },
});
