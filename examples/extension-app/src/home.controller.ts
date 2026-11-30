import { Controller, Get, Header, Inject, Render, Req } from '@nestjs/common';
import { RequestContextFactory } from 'nestvexa';

@Controller()
export class HomeController {
  constructor(
    @Inject(RequestContextFactory)
    private readonly contexts: RequestContextFactory,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Render('home')
  async home(@Req() request: object) {
    const { extensions } = await this.contexts.create(request);
    // Extension values stay on the server; the page picks what it shows.
    return {
      title: 'Extensions',
      release: extensions['release-info']?.['release'],
    };
  }

  @Get('api/health')
  health() {
    return { status: 'ok' };
  }
}
