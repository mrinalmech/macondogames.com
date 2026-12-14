const image = `{
  alt,
  asset { _ref }
}`;

// A clip's file is read with the post. Its poster is an image, filled in
// like the others.
const video = `{
  description,
  "src": file.asset->url,
  poster { asset { _ref } }
}`;

// The post's approved comments, as many as show. A reply shows only under
// its comment, so one whose comment was taken down is not counted.
const commentCount = `count(*[
  _type == "comment" && post._ref == ^._id && status == "approved" &&
  (!defined(parent) || parent->status == "approved")
])`;

// A post's approved comments, oldest first, as every reader sees them. Never
// the email: what this returns reaches every reader's browser.
const approvedComments = `*[_type == "comment" && post._ref == ^._id && status == "approved"] | order(_createdAt asc) {
  _id,
  name,
  body,
  "byStudio": coalesce(byStudio, false),
  "parentId": parent._ref,
  "createdAt": _createdAt
}`;

export const postsQuery = `*[_type == "post" && defined(slug.current)] | order(publishedAt desc) {
  _id,
  title,
  "slug": slug.current,
  publishedAt,
  excerpt,
  postedBy,
  cover ${image},
  "commentCount": ${commentCount}
}`;

// A post with its approved comments. Comments have private IDs
// (lib/comments/ids.ts) and are read with the token like the rest, so a
// commenter's email is never asked for here: what this returns reaches every
// reader's browser.
export const postQuery = `*[_type == "post" && slug.current == $slug][0] {
  _id,
  title,
  "slug": slug.current,
  publishedAt,
  "updatedAt": _updatedAt,
  excerpt,
  postedBy,
  allowComments,
  commentsCloseAt,
  "commentCount": ${commentCount},
  cover ${image},
  "comments": ${approvedComments},
  body[] {
    ...,
    _type == "image" => {
      ...,
      asset { _ref }
    },
    _type == "imagePair" => {
      ...,
      left ${image},
      right ${image}
    },
    _type == "video" => {
      _type,
      _key,
      caption,
      ...${video}
    },
    _type == "videoPair" => {
      _type,
      _key,
      caption,
      left ${video},
      right ${video}
    }
  }
}`;

export const postPathsQuery = `*[_type == "post" && defined(slug.current)] {
  "slug": slug.current,
  "updatedAt": _updatedAt
}`;

// Every post with its text, for the chat's knowledge pack. Pictures keep
// their alt text and captions, and clips their descriptions.
export const chatPostsQuery = `*[_type == "post" && defined(slug.current)] | order(publishedAt desc) {
  title,
  "slug": slug.current,
  publishedAt,
  excerpt,
  postedBy,
  body[] {
    _type,
    _key,
    style,
    listItem,
    children,
    markDefs,
    alt,
    caption,
    description,
    left { alt, description },
    right { alt, description }
  }
}`;

// A post's comments alone, for the copy the open page checks every minute
// (blog/[slug]/comments.json).
export const postCommentsQuery = `*[_type == "post" && slug.current == $slug][0] {
  "comments": ${approvedComments}
}`;

// The rules a new comment meets. The post page reads when comments close.
export const commentSettingsQuery = `*[_id == "commentSettings"][0] {
  autoApprove,
  maxLinks,
  holdWords,
  closeAfterDays
}`;
