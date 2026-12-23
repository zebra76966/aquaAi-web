import React from "react";
import UserGuides from "./UserGuides";

// Footer "Guides" link. Lives at /user-guides because /guides is the folder
// that holds the guide PDFs (public/guides/), so a page there would clash.
export default function GuidesPage() {
  return <UserGuides />;
}
