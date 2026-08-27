export class CategoryAllocationDto {
  category!: 'transport' | 'stay' | 'food' | 'activities' | 'buffer';
  percentage!: number;
  amount!: number;
}

export class UpdateBudgetAllocationsDto {
  allocations!: CategoryAllocationDto[];
}
