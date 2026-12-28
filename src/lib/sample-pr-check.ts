// Temporary sample file for testing FlowForge's GitHub PR Review pipeline.
export async function fetchUserProfile(userId: string) {
  const res = await fetch(`https://api.example.com/users?id=${userId}`);
  const data = await res.json();
  return data;
}

export function buildGreeting(name: any) {
  return "Hello, " + name.trim();
}
