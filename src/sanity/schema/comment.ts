import { defineField, defineType } from "sanity";

// A visitor's comment on a post, or the studio's reply. Visitors' comments
// are written by the site (post-comment.ts), and the studio's by the Reply
// button (actions/comment-actions.tsx), always with an ID under comments.,
// which keeps them out of the public dataset (lib/comments/ids.ts). So the
// Studio does not create them itself.

export const commentStatuses = [
  { title: "Waiting for approval", value: "pending" },
  { title: "Approved", value: "approved" },
  { title: "Spam", value: "spam" },
  { title: "Trash", value: "trash" },
] as const;

export type CommentStatus = (typeof commentStatuses)[number]["value"];

export const comment = defineType({
  name: "comment",
  title: "Comment",
  type: "document",
  fields: [
    defineField({
      name: "status",
      type: "string",
      description: "Only approved comments show on the post.",
      options: { list: [...commentStatuses], layout: "radio" },
      initialValue: "pending",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "heldFor",
      title: "Held for",
      type: "string",
      description: "Why the comment waited for approval.",
      readOnly: true,
      hidden: ({ value }) => !value,
    }),
    defineField({
      name: "post",
      type: "reference",
      to: [{ type: "post" }],
      weak: true,
      readOnly: true,
    }),
    defineField({
      name: "parent",
      title: "In reply to",
      type: "reference",
      to: [{ type: "comment" }],
      weak: true,
      readOnly: true,
      hidden: ({ value }) => !value,
    }),
    defineField({
      name: "name",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "email",
      type: "string",
      description: "Never shown on the site.",
      readOnly: true,
      hidden: ({ value }) => !value,
    }),
    defineField({
      name: "website",
      type: "url",
      validation: (rule) => rule.uri({ scheme: ["http", "https"] }),
    }),
    defineField({
      name: "body",
      title: "Comment",
      type: "text",
      rows: 6,
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "byStudio",
      title: "Written by the studio",
      type: "boolean",
      description: "Shown with the studio's badge.",
      readOnly: true,
      hidden: ({ value }) => !value,
    }),
    defineField({
      name: "notify",
      title: "Emails replies",
      type: "boolean",
      description: "The commenter asked to be emailed when someone replies.",
      readOnly: true,
      hidden: ({ value }) => value === undefined,
    }),
    // The key in the commenter's unsubscribe link.
    defineField({ name: "unsubscribeToken", type: "string", hidden: true }),
    // Set on an approved reply once the comment it answers has been told.
    defineField({ name: "notifiedAt", type: "datetime", hidden: true }),
  ],
  orderings: [
    {
      title: "Newest",
      name: "createdDesc",
      by: [{ field: "_createdAt", direction: "desc" }],
    },
  ],
  preview: {
    select: { name: "name", body: "body", post: "post.title", status: "status" },
    prepare({ name, body, post, status }) {
      const label = commentStatuses.find((entry) => entry.value === status)?.title;
      return {
        title: `${name ?? "Someone"} on ${post ?? "a deleted post"}`,
        subtitle: [label, body].filter(Boolean).join(" · "),
      };
    },
  },
});
