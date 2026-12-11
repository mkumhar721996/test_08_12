import { BadRequestException, Body, Controller, Get, HttpCode, NotFoundException, Param, Post } from '@nestjs/common';
import { Defect, DefectComponent } from './defect.types';
import { DefectsService } from './defects.service';
import { validateCreateDefect } from './validate-defect';

@Controller()
export class DefectsController {
  constructor(private readonly defects: DefectsService) {}

  @Post('defects')
  @HttpCode(201)
  async create(@Body() body: unknown): Promise<Defect> {
    const result = validateCreateDefect(body);
    if (!result.ok) throw new BadRequestException({ errors: result.errors });
    if (!(await this.defects.componentExists(result.value.componentId))) {
      throw new BadRequestException({ errors: { componentId: 'Project / component is required. Choose one.' } });
    }
    return this.defects.create(result.value);
  }

  @Get('defects/:id')
  async get(@Param('id') id: string): Promise<Defect> {
    const defect = await this.defects.findById(id);
    if (!defect) throw new NotFoundException('Defect not found');
    return defect;
  }

  @Get('defect-components')
  listComponents(): Promise<DefectComponent[]> {
    return this.defects.listComponents();
  }
}
