import express from 'express';
import {and, desc, eq, getTableColumns, ilike, or, sql} from "drizzle-orm";
import {departments, subjects} from "../db/schema";
import {index} from "../db";

const router = express.Router();

// Get all subjects with optional search, filtering and pagination
router.get('/', async (req, res) => {
    try {
        const { search, department, page = '1', limit = '10' } = req.query;
        const pageNum = Number.parseInt(String(page), 10);
        const limitNum = Number.parseInt(String(limit), 10);
        const currentPage = Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1;
        const limitPerPageRaw = Number.isFinite(limitNum) && limitNum > 0 ? limitNum : 10;
        const limitPerPage = Math.min(limitPerPageRaw, 100);

        const offset = (currentPage - 1) * limitPerPage;

        const filterConditions = [];

        //if search query exists, filter by subject name OR subject code
        if (search) {
            filterConditions.push(
                or(
                    ilike(subjects.name, `%${search}%`),
                    ilike(subjects.code, `%${search}%`)
                )
            )
        }

        //if department filter exists, match department name
        if(department) {
            filterConditions.push(ilike(departments.name, `%${department}%`));
        }

        //Combine all filters using AND if any exist
        const whereClause = filterConditions.length > 0 ? and(...filterConditions) : undefined;

        const countResult = await index
            .select({ count: sql<number> `count(*)`})
            .from(subjects)
            .leftJoin(departments, eq(subjects.departmentID, departments.id))
            .where(whereClause);

        const totalCount = countResult[0]?.count?? 0;

        const subjectList = await index
            .select({
                ...getTableColumns(subjects),
                department: {...getTableColumns(departments)}
            }).from(subjects).leftJoin(departments, eq(subjects.departmentID, departments.id))
            .where(whereClause)
            .orderBy(desc(subjects.createdAt))
            .limit(limitPerPage)
            .offset(offset);

        res.status(200).json({
            data: subjectList,
            pagination: {
                page:currentPage,
                limit: limitPerPage,
                total: totalCount,
                totalPage: Math.ceil(totalCount/ limitPerPage),
            }
        })
    } catch (e) {
        console.error(`Get /subjects error: ${e}`);
        res.status(500).json({error: 'Failed to get subjects'});
    }
})

export default router;