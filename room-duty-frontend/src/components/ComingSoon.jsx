export default function ComingSoon({ title, note }) {
  return (
    <>
      <h1>{title}</h1>
      <div className="card center"><p className="muted">{note}</p></div>
    </>
  );
}
