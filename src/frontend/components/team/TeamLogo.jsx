import { useState } from "react";

function TeamLogo({ imageUrl, fallback }) {
  const [failedUrl, setFailedUrl] = useState(null);
  if (!imageUrl || failedUrl === imageUrl) return fallback;
  return <img src={imageUrl} alt="" onError={() => setFailedUrl(imageUrl)} />;
}

export default TeamLogo;
