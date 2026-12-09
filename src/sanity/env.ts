// Public project coordinates. They ship in the browser bundle.
// A read token, when the site starts fetching posts, stays in .env.local.
export const projectId = "b8mckh8j";

// The dataset the live site reads.
export const liveDataset = "production";

// Local dev can point the site and its Studio at a copy, so trying an edit or
// a script cannot change the live blog. Set NEXT_PUBLIC_SANITY_DATASET in
// .env.local after making one (`npx sanity dataset copy production development`).
// Unset, everything reads and writes the live dataset.
export const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || liveDataset;
