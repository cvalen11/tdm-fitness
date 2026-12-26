/** Username box set up for password managers and phone keyboards. */
export function UsernameField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="field-label">Username</span>
      <input
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        maxLength={30}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field"
      />
    </label>
  );
}

export function PasswordField({
  label = "Password",
  isNew = false,
  value,
  onChange,
}: {
  label?: string;
  /** Being chosen now, rather than an existing one. */
  isNew?: boolean;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      <input
        type="password"
        name={isNew ? "new-password" : "password"}
        autoComplete={isNew ? "new-password" : "current-password"}
        required
        minLength={isNew ? 8 : undefined}
        maxLength={200}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field"
      />
      {isNew && <span className="mt-1 block text-xs text-chalk-500">At least 8 characters</span>}
    </label>
  );
}
