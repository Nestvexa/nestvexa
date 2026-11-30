import { Module } from '@nestjs/common';
import { NestvexaModule } from 'nestvexa';
import { fileURLToPath } from 'node:url';
import { HomeController } from './home.controller.js';

const views = fileURLToPath(new URL('../views', import.meta.url));

@Module({
  imports: [
    NestvexaModule.forRoot({ views: { root: views, layout: 'layout' } }),
  ],
  controllers: [HomeController],
})
export class AppModule {}
