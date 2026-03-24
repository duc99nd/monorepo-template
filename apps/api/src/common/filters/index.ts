export * from './http-exception.filter';

export const httpExceptionFilterProviders = [
  {
    provide: 'HTTP_EXCEPTION_FILTER',
    useFactory: () => {
      const { GlobalExceptionFilter } = require('./http-exception.filter');
      return new GlobalExceptionFilter();
    },
  },
];
