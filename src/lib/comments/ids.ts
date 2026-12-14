// A comment's document ID. The dataset is public, so anyone can query it
// without a token, but Sanity serves a document whose ID has a dot in it
// only to a request with one. Every comment lives under comments., so a
// commenter's email, and a comment no one has approved, stay private.

export const commentIdPrefix = "comments.";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function newCommentId() {
  return `${commentIdPrefix}${crypto.randomUUID()}`;
}

// The random part, which links and addresses carry.
export function commentKey(id: string) {
  return id.startsWith(commentIdPrefix) ? id.slice(commentIdPrefix.length) : id;
}

export function isCommentKey(value: string) {
  return uuid.test(value);
}

export function isCommentId(value: string) {
  return value.startsWith(commentIdPrefix) && isCommentKey(commentKey(value));
}

// The comment's own address on its post, such as /blog/post#comment-<key>.
export function commentAnchor(id: string) {
  return `comment-${commentKey(id)}`;
}
