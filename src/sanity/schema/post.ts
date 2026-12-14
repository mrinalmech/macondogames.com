import { defineArrayMember, defineField, defineType } from "sanity";
import { PairInput } from "@/sanity/inputs/pair-input";

function bodyImage(name: string, title: string) {
  return defineField({
    name,
    title,
    type: "image",
    options: { hotspot: true },
    fields: [
      defineField({
        name: "alt",
        title: "Alternative text",
        type: "string",
      }),
    ],
    validation: (rule) => rule.required(),
  });
}

// A short looping clip, shown muted. An MP4 is a fraction of the GIF it
// replaces. The poster holds the clip's box before it plays, stands in for it
// under reduced motion, and gives the blurred preview.
function videoFields() {
  return [
    defineField({
      name: "file",
      title: "Video",
      type: "file",
      description: "An MP4. It plays muted and loops.",
      options: { accept: "video/mp4" },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "poster",
      title: "Poster",
      type: "image",
      description:
        "A still of the clip, such as its first frame. It shows until the clip plays, and instead of it for readers who turn motion off.",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "description",
      title: "Description",
      type: "string",
      description: "What the clip shows, in one short sentence. Screen readers read this.",
      validation: (rule) => rule.required(),
    }),
  ];
}

const videoPreview = {
  select: { title: "description", media: "poster" },
};

export const post = defineType({
  name: "post",
  title: "Post",
  type: "document",
  fields: [
    defineField({
      name: "title",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "slug",
      type: "slug",
      options: { source: "title" },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "publishedAt",
      title: "Published at",
      type: "datetime",
      description: "The original publication date.",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "postedBy",
      title: "Posted by",
      type: "string",
      description: "Your name is added the first time this post is published.",
      readOnly: true,
    }),
    defineField({
      name: "excerpt",
      type: "text",
      rows: 3,
    }),
    defineField({
      name: "cover",
      type: "image",
      options: { hotspot: true },
      fields: [
        defineField({
          name: "alt",
          title: "Alternative text",
          type: "string",
          validation: (rule) => rule.required(),
        }),
      ],
    }),
    defineField({
      name: "body",
      type: "array",
      of: [
        defineArrayMember({
          type: "block",
          styles: [
            { title: "Normal", value: "normal" },
            { title: "Heading 2", value: "h2" },
            { title: "Heading 3", value: "h3" },
          ],
          marks: {
            decorators: [
              { title: "Strong", value: "strong" },
              { title: "Emphasis", value: "em" },
            ],
            annotations: [
              {
                name: "link",
                type: "object",
                title: "Link",
                fields: [
                  defineField({
                    name: "href",
                    type: "url",
                    validation: (rule) => rule.required(),
                  }),
                ],
              },
            ],
          },
        }),
        defineArrayMember({
          type: "image",
          options: { hotspot: true },
          fields: [
            defineField({
              name: "alt",
              title: "Alternative text",
              type: "string",
            }),
            defineField({
              name: "caption",
              type: "text",
              rows: 2,
            }),
          ],
        }),
        defineArrayMember({
          type: "object",
          name: "imagePair",
          title: "Image pair",
          fields: [
            bodyImage("left", "Left image"),
            bodyImage("right", "Right image"),
            defineField({
              name: "caption",
              title: "Caption",
              type: "text",
              rows: 2,
            }),
          ],
          components: { input: PairInput },
          preview: {
            select: { title: "caption", media: "left" },
            prepare({ title, media }) {
              return { title: title || "Image pair", media };
            },
          },
        }),
        defineArrayMember({
          type: "object",
          name: "video",
          title: "Video",
          fields: [
            ...videoFields(),
            defineField({
              name: "caption",
              type: "text",
              rows: 2,
            }),
          ],
          preview: videoPreview,
        }),
        defineArrayMember({
          type: "object",
          name: "videoPair",
          title: "Video pair",
          fields: [
            defineField({
              name: "left",
              title: "Left video",
              type: "object",
              fields: videoFields(),
              preview: videoPreview,
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: "right",
              title: "Right video",
              type: "object",
              fields: videoFields(),
              preview: videoPreview,
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: "caption",
              title: "Caption",
              type: "text",
              rows: 2,
            }),
          ],
          components: { input: PairInput },
          preview: {
            select: { title: "caption", media: "left.poster" },
            prepare({ title, media }) {
              return { title: title || "Video pair", media };
            },
          },
        }),
      ],
    }),
    defineField({
      name: "allowComments",
      title: "Allow comments",
      type: "boolean",
      description: "Off hides the comment form. Approved comments stay on the post.",
      initialValue: true,
    }),
    defineField({
      name: "commentsCloseAt",
      title: "Close comments on",
      type: "datetime",
      description:
        "Optional. After this, the post takes no new comments. Comment settings can also close every post a set number of days after it is published.",
      hidden: ({ document }) => document?.allowComments === false,
    }),
  ],
  orderings: [
    {
      title: "Published",
      name: "publishedAtDesc",
      by: [{ field: "publishedAt", direction: "desc" }],
    },
  ],
  preview: {
    select: {
      title: "title",
      subtitle: "publishedAt",
      media: "cover",
    },
  },
});
