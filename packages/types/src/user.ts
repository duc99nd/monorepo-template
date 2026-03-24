export interface User {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  role: 'USER' | 'ADMIN';
  locale: 'EN' | 'VI';
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserDto {
  email: string;
  name?: string;
  password: string;
  locale?: 'EN' | 'VI';
}

export interface UpdateUserDto {
  name?: string;
  image?: string;
  locale?: 'EN' | 'VI';
}
