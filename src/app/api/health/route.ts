export function GET() {
  return Response.json({
    portal: "admin",
    status: "ok",
    runtime: "nextjs",
  });
}