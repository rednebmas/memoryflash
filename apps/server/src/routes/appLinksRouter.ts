import { Router } from 'express';
import { APP_SITE_ASSOCIATION } from '../services/lessonLinks';

const router = Router();

router.get('/.well-known/apple-app-site-association', (_, res) => {
	res.json(APP_SITE_ASSOCIATION);
});

export { router as appLinksRouter };
