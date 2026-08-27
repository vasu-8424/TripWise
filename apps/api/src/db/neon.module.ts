import { Global, Module } from '@nestjs/common';

import { NeonService } from './neon.service';

/**
 * NeonModule — globally available database module.
 *
 * Decorated with @Global() so you don't need to import it in every feature
 * module — just import it once in AppModule.
 */
@Global()
@Module({
  providers: [NeonService],
  exports: [NeonService],
})
export class NeonModule {}
