const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;
const NAME_MAX = 80;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return "Введите email.";
  if (!EMAIL_PATTERN.test(email)) return "Проверьте адрес email.";
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return "Введите пароль.";
  if (value.length < PASSWORD_MIN) {
    return `Пароль должен быть не короче ${PASSWORD_MIN} символов.`;
  }
  if (value.length > PASSWORD_MAX) {
    return `Пароль слишком длинный. Максимум ${PASSWORD_MAX} символов.`;
  }
  return null;
}

export function validatePasswordConfirm(
  password: string,
  confirm: string,
): string | null {
  if (!confirm) return "Повторите пароль.";
  if (password !== confirm) return "Пароли не совпадают.";
  return null;
}

export function validateName(value: string): string | null {
  const name = value.trim();
  if (!name) return "Введите имя.";
  if (name.length > NAME_MAX) {
    return `Имя слишком длинное. Максимум ${NAME_MAX} символов.`;
  }
  return null;
}
