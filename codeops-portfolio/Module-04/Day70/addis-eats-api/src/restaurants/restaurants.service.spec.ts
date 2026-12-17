import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import { RESTAURANT_REPOSITORY } from './restaurant.repository';
import { STORAGE_SERVICE } from '../common/storage/storage.service';

describe('RestaurantsService', () => {
  let service: RestaurantsService;

  const mockRestaurantRepository = {
    all: jest.fn(),
    byId: jest.fn(),
    save: jest.fn(),
  };

const mockStorageService = {
  put: jest.fn<(key: string, buffer: Buffer, mime: string) => Promise<void>>(),
};

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RestaurantsService,
        {
          provide: RESTAURANT_REPOSITORY,
          useValue: mockRestaurantRepository,
        },
        {
          provide: STORAGE_SERVICE,
          useValue: mockStorageService,
        },
      ],
    }).compile();

    service = module.get<RestaurantsService>(RestaurantsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('returns all restaurants when isOpen is omitted', () => {
      const rows = [
        { id: 1, name: 'A', isOpen: true },
        { id: 2, name: 'B', isOpen: false },
      ];
      mockRestaurantRepository.all.mockReturnValue(rows);

      expect(service.findAll()).toEqual(rows);
      expect(mockRestaurantRepository.all).toHaveBeenCalled();
    });

    it('filters by isOpen=true', () => {
      mockRestaurantRepository.all.mockReturnValue([
        { id: 1, name: 'A', isOpen: true },
        { id: 2, name: 'B', isOpen: false },
      ]);

      const result = service.findAll(true);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(1);
    });

    it('filters by isOpen=false', () => {
      mockRestaurantRepository.all.mockReturnValue([
        { id: 1, name: 'A', isOpen: true },
        { id: 2, name: 'B', isOpen: false },
      ]);

      const result = service.findAll(false);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(2);
    });
  });

  describe('findOne', () => {
    it('returns the restaurant when found', () => {
      const row = { id: 1, name: 'A' };
      mockRestaurantRepository.byId.mockReturnValue(row);

      expect(service.findOne(1)).toEqual(row);
      expect(mockRestaurantRepository.byId).toHaveBeenCalledWith(1);
    });

    it('throws NotFoundException when missing', () => {
      mockRestaurantRepository.byId.mockReturnValue(undefined);

      expect(() => service.findOne(99)).toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('assigns the next id and defaults isOpen to true', () => {
      mockRestaurantRepository.all.mockReturnValue([{ id: 1 }, { id: 5 }]);
      mockRestaurantRepository.save.mockImplementation((r: any) => r);

      const dto = { name: 'New Place' } as any;
      const result = service.create(dto);

      expect(result).toMatchObject({ name: 'New Place', id: 6, isOpen: true });
      expect(mockRestaurantRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 6, isOpen: true }),
      );
    });

    it('respects an explicit isOpen=false', () => {
      mockRestaurantRepository.all.mockReturnValue([]);
      mockRestaurantRepository.save.mockImplementation((r: any) => r);

      const result = service.create({ name: 'Closed', isOpen: false } as any);
      expect(result.isOpen).toBe(false);
      expect(result.id).toBe(1);
    });
  });

  describe('setImage', () => {
    it('stores the image and updates the restaurant imageKey', async () => {
      const restaurant: any = { id: 1, name: 'A', imageKey: undefined };
      mockRestaurantRepository.byId.mockReturnValue(restaurant);
      mockRestaurantRepository.save.mockImplementation((r: any) => r);
      // mockStorageService.put.mockResolvedValue(undefined);

      // PNG magic bytes — file-type detects this as image/png
      const pngBuffer = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
        0x49, 0x48, 0x44, 0x52,
      ]);

      const result = await service.setImage(1, { buffer: pngBuffer });

      expect(mockStorageService.put).toHaveBeenCalledWith(
        expect.stringMatching(/^restaurants\/.+\.png$/),
        pngBuffer,
        'image/png',
      );
      expect(result.imageKey).toMatch(/^restaurants\/.+\.png$/);
      expect(mockRestaurantRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1 }),
      );
    });

    it('throws NotFoundException when the restaurant does not exist', async () => {
      mockRestaurantRepository.byId.mockReturnValue(undefined);

      await expect(
        service.setImage(99, { buffer: Buffer.from([]) }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws when the buffer is not a recognized file type', async () => {
      const restaurant: any = { id: 1, name: 'A' };
      mockRestaurantRepository.byId.mockReturnValue(restaurant);

      await expect(
        service.setImage(1, { buffer: Buffer.from('not-an-image') }),
      ).rejects.toThrow('Invalid file format');
    });
  });
});
