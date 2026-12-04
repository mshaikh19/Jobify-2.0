export function getGenderAvatarConfig(gender) {
  const g = (gender || "").toLowerCase();
  if (g === "female") {
    return { style: "avataaars", seed: "jobify-female-default", backgroundColor: "ffd5dc,d1d4f9,c0aede,b6e3f4" };
  }
  // Default to male for unspecified/other to keep one consistent image for all non-female users.
  return { style: "avataaars", seed: "jobify-male-default", backgroundColor: "b6e3f4,c0aede,d1d4f9" };
}

export function getDefaultAvatarUrl({ role, gender, companyName } = {}) {
  if (role === "employer") {
    const seed = companyName?.trim() || "employer-default";
    return `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(seed)}&radius=50&backgroundColor=b6e3f4,c0aede,d1d4e9`;
  }
  const { style, seed, backgroundColor } = getGenderAvatarConfig(gender);
  return `https://api.dicebear.com/7.x/${style}/svg?seed=${encodeURIComponent(seed)}&radius=50&backgroundColor=${backgroundColor}`;
}

export function getUserAvatarUrl(user) {
  if (!user) return getDefaultAvatarUrl();
  if (user.avatar_url) return user.avatar_url;
  return getDefaultAvatarUrl({
    role: user.role,
    gender: user.gender,
    companyName: user.company_name,
  });
}
