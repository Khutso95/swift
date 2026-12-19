import type { DriverPost, SeatRequest } from "../types";

export function heldSeats(postId: string, requests: SeatRequest[]) {
  return requests
    .filter((request) => request.postId === postId && request.status === "accepted")
    .reduce((sum, request) => sum + request.seats, 0);
}

export function openPending(posts: DriverPost[], requests: SeatRequest[]) {
  const openIds = new Set(posts.filter((post) => post.status === "scheduled").map((post) => post.id));
  return requests.filter((request) => request.status === "pending" && openIds.has(request.postId));
}

export function confirmedFares(posts: DriverPost[], requests: SeatRequest[]) {
  let total = 0;
  for (const post of posts) {
    if (post.status !== "scheduled") continue;
    for (const request of requests) {
      if (request.postId !== post.id || request.status !== "accepted") continue;
      total += post.mode === "shared" ? post.price * request.seats : post.price;
    }
  }
  return total;
}
