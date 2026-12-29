export function Greeting({ message }: { message: string }) {
  return (
    <main className="p-8">
      <h1 className="text-4xl font-bold">{message}</h1>
    </main>
  )
}
