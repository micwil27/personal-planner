interface ActionIconProps {
  name: "edit" | "delete" | "more";
}

export default function ActionIcon({ name }: ActionIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === "edit" ? (
        <path d="m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z" />
      ) : name === "more" ? (
        <path strokeWidth="3" d="M5 12h.01M12 12h.01M19 12h.01" />
      ) : (
        <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7" />
      )}
    </svg>
  );
}
