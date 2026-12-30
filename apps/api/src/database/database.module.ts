import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { connect, type DatabaseConnection } from './database.js';

const CONNECTION = Symbol('CONNECTION');
export const DATABASE = Symbol('DATABASE');

export const InjectDatabase = () => Inject(DATABASE);

@Global()
@Module({
  providers: [
    { provide: CONNECTION, useFactory: () => connect(process.env.DATABASE_URL) },
    {
      provide: DATABASE,
      useFactory: (connection: DatabaseConnection) => connection.db,
      inject: [CONNECTION],
    },
  ],
  exports: [DATABASE],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(CONNECTION) private readonly connection: DatabaseConnection) {}

  async onApplicationShutdown(): Promise<void> {
    await this.connection.close();
  }
}
