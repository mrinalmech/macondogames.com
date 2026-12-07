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

export const postsQuery = `*[_type == "post" && defined(slug.current)] | order(publishedAt desc) {
  _id,
  title,
  "slug": slug.current,
  publishedAt,
  excerpt,
  postedBy,
  cover ${image}
}`;

export const postQuery = `*[_type == "post" && slug.current == $slug][0] {
  _id,
  title,
  "slug": slug.current,
  publishedAt,
  "updatedAt": _updatedAt,
  excerpt,
  postedBy,
  cover ${image},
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

export const postSlugsQuery = `*[_type == "post" && defined(slug.current)] {
  "slug": slug.current
}`;

export const sitemapPostsQuery = `*[_type == "post" && defined(slug.current)] {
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
